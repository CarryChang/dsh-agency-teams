/** Local workspace preferences, immutable definition revisions and session-owned runs. */
import { DatabaseSync } from 'node:sqlite'
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { homedir } from 'node:os'
import { createHash, randomUUID } from 'node:crypto'

const schema=2

/** Stable workspace identity without exposing the path in the database.
 * @param {object} ctx Host services.
 * @param {object} session Current DSH session.
 * @returns {string} Directory and execution host fingerprint.
 */
export function workspace(ctx,session) {
  const wd=ctx.get('workingDirectory')
  const host=wd?.host?.(session)
  const cwd=host?.cwd || wd?.get?.(session) || session.header?.cwd
  return createHash('sha256').update(JSON.stringify([host?.id||'local',cwd||session.id])).digest('hex')
}

/** A single Host owns its connection. Writes use optimistic revisions across processes. */
export class AgencyStore {
  constructor(file=join(process.env.DSH_HOME || join(homedir(),'.dsh'),'agency-teams','teams.sqlite')) {
    if(file!==':memory:') mkdirSync(dirname(file),{recursive:true,mode:0o700})
    const db=this.db=new DatabaseSync(file)
    this.readOnly=false
    this.backup=null
    try {
      db.exec('PRAGMA busy_timeout=3000')
      const version=db.prepare('PRAGMA user_version').get().user_version
      let effectiveVersion=version
      if(version>schema) throw Error('专家库版本较新，请升级插件后重试')
      db.exec('PRAGMA journal_mode=WAL')
      if(!version) {
        db.exec(`BEGIN IMMEDIATE;
        CREATE TABLE IF NOT EXISTS library(space TEXT PRIMARY KEY, rev INTEGER NOT NULL, data TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS versions(space TEXT, id TEXT, version INTEGER, data TEXT NOT NULL, PRIMARY KEY(space,id,version));
        CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, space TEXT, sid TEXT, rev INTEGER, updated INTEGER, reason TEXT, data TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS votes(id INTEGER PRIMARY KEY AUTOINCREMENT, space TEXT NOT NULL, sid TEXT NOT NULL, run_id TEXT NOT NULL, vote INTEGER NOT NULL, created INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS dismissed(space TEXT NOT NULL, key TEXT NOT NULL, item TEXT NOT NULL, dismissed INTEGER NOT NULL, PRIMARY KEY(space,key));
        CREATE TABLE IF NOT EXISTS role_scores(space TEXT NOT NULL, role TEXT NOT NULL, score INTEGER NOT NULL, PRIMARY KEY(space,role));
        CREATE INDEX IF NOT EXISTS timeline ON runs(space,sid,updated DESC);
        PRAGMA user_version=2;
        COMMIT;`)
        effectiveVersion=2
      } else if(version===1) {
        try {
          if(file!==':memory:') {
            db.exec('PRAGMA wal_checkpoint(FULL)')
            this.backup=file+'.bak-'+Date.now()
            copyFileSync(file,this.backup)
          }
          db.exec(`BEGIN IMMEDIATE;
            ALTER TABLE runs ADD COLUMN reason TEXT;
            CREATE TABLE IF NOT EXISTS votes(id INTEGER PRIMARY KEY AUTOINCREMENT, space TEXT NOT NULL, sid TEXT NOT NULL, run_id TEXT NOT NULL, vote INTEGER NOT NULL, created INTEGER NOT NULL);
            CREATE TABLE IF NOT EXISTS dismissed(space TEXT NOT NULL, key TEXT NOT NULL, item TEXT NOT NULL, dismissed INTEGER NOT NULL, PRIMARY KEY(space,key));
            CREATE TABLE IF NOT EXISTS role_scores(space TEXT NOT NULL, role TEXT NOT NULL, score INTEGER NOT NULL, PRIMARY KEY(space,role));
            PRAGMA user_version=2;
            COMMIT;`)
          effectiveVersion=2
        } catch(error) {
          try { db.exec('ROLLBACK') } catch(_rollbackError) { /* The migration transaction already ended. */ }
          this.readOnly=true
          this.migrationError=error
        }
      }
      this.statements=new Map()
      this.schemaVersion=effectiveVersion
    } catch(error) {db.close();throw error}
  }
  /** Reject mutations after a failed schema migration while keeping catalog reads available. */
  writable(){
    if(this.readOnly) throw Error('本地专家库迁移失败，当前为只读推荐模式')
  }
  statement(sql) {
    if(!this.statements.has(sql)) this.statements.set(sql,this.db.prepare(sql))
    return this.statements.get(sql)
  }
  close(){this.db.close()}
  atomic(fn){
    this.writable()
    this.db.exec('BEGIN IMMEDIATE')
    try {const result=fn();this.db.exec('COMMIT');return result}
    catch(error){this.db.exec('ROLLBACK');throw error}
  }
  library(space) {
    const row=this.statement('SELECT data FROM library WHERE space=?').get(space)
    const value=row?JSON.parse(row.data):{rev:0,policy:'smart',proactive:true,learning:true,roles:[],flows:[],drafts:[],scores:{}}
    if(typeof value.proactive!=='boolean') value.proactive=true
    if(this.schemaVersion>=2) {
      value.roleScores=this.roleScores(space)
      const ignored=new Set(this.statement('SELECT key FROM dismissed WHERE space=?').all(space).map(row=>row.key))
      value.drafts=value.drafts.filter(draft=>!ignored.has(draft.key))
    }
    return value
  }
  /** Return role-level feedback scores kept outside the mutable library JSON. */
  roleScores(space){
    return Object.fromEntries(this.statement('SELECT role,score FROM role_scores WHERE space=?').all(space).map(row=>[row.role,row.score]))
  }
  /** A read-only snapshot for routing. Mutations always read a private copy via library(). */
  routing(space){
    const rev=this.statement('SELECT rev FROM library WHERE space=?').get(space)?.rev??0
    if(this.cache?.space!==space||this.cache.library.rev!==rev) this.cache={space,library:this.library(space)}
    return this.cache.library
  }
  save(space,library) {
    this.writable()
    const data=JSON.stringify({...library,rev:library.rev+1})
    const result=this.statement(`INSERT INTO library VALUES (?,?,?)
      ON CONFLICT(space) DO UPDATE SET rev=excluded.rev,data=excluded.data WHERE library.rev=?`)
      .run(space,library.rev+1,data,library.rev)
    if(!result.changes) throw Error('专家库已变更，请刷新后重试')
    library.rev++
  }
  archive(space,item){
    this.writable()
    this.statement('INSERT INTO versions VALUES (?,?,?,?)').run(space,item.id,item.version,JSON.stringify(item))
  }
  /** Keep an ignored proposal key so an old client cannot recreate it silently. */
  dismiss(space,key,item){
    this.writable()
    this.statement('INSERT INTO dismissed VALUES (?,?,?,?) ON CONFLICT(space,key) DO UPDATE SET item=excluded.item,dismissed=excluded.dismissed').run(space,key,JSON.stringify(item),Date.now())
  }
  /** Append one user vote for the completed run. */
  vote(space,sid,runId,value){
    this.writable()
    this.statement('INSERT INTO votes(space,sid,run_id,vote,created) VALUES (?,?,?,?,?)').run(space,sid,runId,value,Date.now())
  }
  /** Update the bounded score for one role. */
  roleVote(space,role,value){
    this.writable()
    this.statement('INSERT INTO role_scores(space,role,score) VALUES (?,?,?) ON CONFLICT(space,role) DO UPDATE SET score=MAX(-10,MIN(10,role_scores.score+excluded.score))').run(space,role,value)
  }
  /** Remove role feedback before replacing a workspace catalog from a backup. */
  clearRoleScores(space){
    this.writable()
    this.statement('DELETE FROM role_scores WHERE space=?').run(space)
  }
  version(space,id,version){
    const row=this.statement('SELECT data FROM versions WHERE space=? AND id=? AND version=?').get(space,id,version)
    if(!row) throw Error('找不到该版本')
    return JSON.parse(row.data)
  }
  latest(space,sid) {
    const row=this.statement('SELECT data FROM runs WHERE space=? AND sid=? ORDER BY updated DESC,rowid DESC LIMIT 1').get(space,sid)
    return row && JSON.parse(row.data)
  }
  history(space,sid){
    return this.statement('SELECT data FROM runs WHERE space=? AND sid=? ORDER BY updated DESC,rowid DESC LIMIT 12').all(space,sid).map(row=>JSON.parse(row.data))
  }
  /** Export the editable workspace catalog without exposing SQLite internals. */
  export(space,sid){
    return {schemaVersion:1,library:this.library(space),history:this.history(space,sid)}
  }
  run(space,sid,run) {
    this.writable()
    const copy={...run,id:run.id||randomUUID(),rev:(run.rev||0)+1,updated:Date.now()}
    const result=this.statement(`INSERT INTO runs(id,space,sid,rev,updated,reason,data) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
      rev=excluded.rev,updated=excluded.updated,reason=excluded.reason,data=excluded.data WHERE runs.rev=? AND runs.space=? AND runs.sid=?`)
      .run(copy.id,space,sid,copy.rev,copy.updated,copy.reason||null,JSON.stringify(copy),copy.rev-1,space,sid)
    if(!result.changes) throw Error('任务已更新，请刷新后重试')
    Object.assign(run,copy)
    return run
  }
  clear(space,sid){
    this.writable()
    this.statement('DELETE FROM runs WHERE space=? AND sid=?').run(space,sid)
  }
}
