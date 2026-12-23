/** What the rights confirmation was given for. While none of it changes, an edit needs no new confirmation. */
export interface RightsBasis{rightsStatus:string;attributedAuthor:string;sourceUrl:string|null}
export const rightsBasisChanged=(before:RightsBasis,after:RightsBasis)=>
 before.rightsStatus!==after.rightsStatus||before.attributedAuthor!==after.attributedAuthor||(before.sourceUrl??'')!==(after.sourceUrl??'');
