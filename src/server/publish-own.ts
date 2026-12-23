/** The owner's one-step publication of an own draft or edit: submission and approval in a single transaction. */
import type {Client} from '@libsql/client';
import {inWrite} from './write-transaction.ts';
import {submitArticleIn} from './article-service.ts';
import {reviewArticleIn,ReviewDenied} from './moderation-service.ts';
import {changeEditStatusIn,reviewEditIn} from './article-edits.ts';
import {canPublishOwn,isRole} from './roles.ts';

export interface OwnPublication{articleId:string;version:number;editId?:string;rightsConfirmed:boolean}
export async function publishOwn(db:Pick<Client,'transaction'>,userId:string,{articleId,version,editId,rightsConfirmed}:OwnPublication){
 return inWrite(db,async tx=>{
  const role=(await tx.execute({sql:"SELECT role FROM users WHERE id=? AND status='active'",args:[userId]})).rows[0]?.role;
  if(!isRole(role)||!canPublishOwn(role))throw new ReviewDenied();
  if(editId){
   const edit=await changeEditStatusIn(tx,userId,articleId,version,'submit',editId);
   const result=await reviewEditIn(tx,userId,editId,edit.version,'approved','',rightsConfirmed);
   return {id:articleId,status:'published',version:result.version};
  }
  const article=await submitArticleIn(tx,userId,articleId,version);
  return {id:articleId,...await reviewArticleIn(tx,userId,articleId,article.version,'approved','',rightsConfirmed)};
 });
}
