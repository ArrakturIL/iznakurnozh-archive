/** Everything the cabinet menu counts. A failed counter is shown as nothing and never hides the menu. */
import type {Client} from '@libsql/client';
import type {PublicAccount} from './account-service.ts';
import {listAuthorNotices} from './author-notices.ts';
import {countUnreadContact} from './contact-service.ts';
import {countPendingClaims} from './facebook-authors.ts';
import {can} from './roles.ts';
import {countStaffQueues,type StaffCounters} from './staff-counters.ts';

export interface NavCounters extends StaffCounters{contact:number;claims:number;decisions:number}
export const NO_COUNTERS:NavCounters={contact:0,claims:0,decisions:0,review:0,removals:0,appeals:0};

export async function loadNavCounters(db:Pick<Client,'execute'>,account:Pick<PublicAccount,'id'|'role'>):Promise<NavCounters>{
  const none=()=>0;
  const [contact,claims,decisions,queues]=await Promise.all([
    can(account.role,'contact:read')?countUnreadContact(db).catch(none):0,
    countPendingClaims(db,account.id).catch(none),
    listAuthorNotices(db,account.id).then(list=>list.length).catch(none),
    countStaffQueues(db,account).catch(()=>({review:0,removals:0,appeals:0})),
  ]);
  return {contact,claims,decisions,...queues};
}
