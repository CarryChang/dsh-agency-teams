/** Local workspace preferences, immutable definition revisions and session-owned runs. */
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { homedir } from 'node:os'
import { createHash, randomUUID } from 'node:crypto'

const schema=1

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
    try {
      db.exec('PRAGMA busy_timeout=1000')
      const version=db.prepare('PRAGMA user_version').get().user_version
      if(version>schema) throw Error('专家库版本较新，请升级插件后重试')
      db.exec('PRAGMA journal_mode=WAL')
      if(!version) db.exec(`BEGIN IMMEDIATE;
        CREATE TABLE IF NOT EXISTS library(space TEXT PRIMARY KEY, rev INTEGER NOT NULL, data TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS versions(space TEXT, id TEXT, version INTEGER, data TEXT NOT NULL, PRIMARY KEY(space,id,version));
        CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, space TEXT, sid TEXT, rev INTEGER, updated INTEGER, data TEXT NOT NULL);
        CREATE INDEX IF NOT EXISTS timeline ON runs(space,sid,updated DESC);
        PRAGMA user_version=1;
        COMMIT;`)
      this.statements=new Map()
    } catch(error) {db.close();throw error}
  }
  statement(sql) {
    if(!this.statements.has(sql)) this.statements.set(sql,this.db.prepare(sql))
    return this.statements.get(sql)
  }
  close(){this.db.close()}
  atomic(fn){
    this.db.exec('BEGIN IMMEDIATE')
    try {const result=fn();this.db.exec('COMMIT');return result}
    catch(error){this.db.exec('ROLLBACK');throw error}
  }
  library(space) {
    const row=this.statement('SELECT data FROM library WHERE space=?').get(space)
    if(row) return JSON.parse(row.data)
    return {rev:0,policy:'smart',learning:true,roles:[],flows:[],drafts:[],scores:{}}
  }
  /** A read-only snapshot for routing. Mutations always read a private copy via library(). */
  routing(space){
    const rev=this.statement('SELECT rev FROM library WHERE space=?').get(space)?.rev??0
    if(this.cache?.space!==space||this.cache.library.rev!==rev) this.cache={space,library:this.library(space)}
    return this.cache.library
  }
  save(space,library) {
    const data=JSON.stringify({...library,rev:library.rev+1})
    const result=this.statement(`INSERT INTO library VALUES (?,?,?)
      ON CONFLICT(space) DO UPDATE SET rev=excluded.rev,data=excluded.data WHERE library.rev=?`)
      .run(space,library.rev+1,data,library.rev)
    if(!result.changes) throw Error('专家库已变更，请刷新后重试')
    library.rev++
  }
  archive(space,item){
    this.statement('INSERT INTO versions VALUES (?,?,?,?)').run(space,item.id,item.version,JSON.stringify(item))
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
  run(space,sid,run) {
    const copy={...run,id:run.id||randomUUID(),rev:(run.rev||0)+1,updated:Date.now()}
    const result=this.statement(`INSERT INTO runs VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
      rev=excluded.rev,updated=excluded.updated,data=excluded.data WHERE runs.rev=? AND runs.space=? AND runs.sid=?`)
      .run(copy.id,space,sid,copy.rev,copy.updated,JSON.stringify(copy),copy.rev-1,space,sid)
    if(!result.changes) throw Error('任务已更新，请刷新后重试')
    Object.assign(run,copy)
    return run
  }
  clear(space,sid){
    this.statement('DELETE FROM runs WHERE space=? AND sid=?').run(space,sid)
  }
}
