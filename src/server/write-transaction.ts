import type {Client,Transaction} from '@libsql/client';
/** Runs the work in one write transaction: everything is stored, or nothing is. */
export async function inWrite<T>(db:Pick<Client,'transaction'>,work:(tx:Transaction)=>Promise<T>):Promise<T>{
 const tx=await db.transaction('write');
 try{const result=await work(tx);await tx.commit();return result;}
 catch(error){await tx.rollback().catch(()=>{});throw error;}
}
