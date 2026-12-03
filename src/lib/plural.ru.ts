export type NounForms=readonly [string,string,string];
export function plural(n:number,forms:NounForms):string{
 const a=Math.abs(n),last=a%10,lastTwo=a%100;
 if(!Number.isInteger(a))return forms[1];
 return last===1&&lastTwo!==11?forms[0]:last>=2&&last<=4&&!(lastTwo>=12&&lastTwo<=14)?forms[1]:forms[2];
}
export const countLabel=(n:number,forms:NounForms):string=>n+' '+plural(n,forms);
export const publicationForms=['публикация','публикации','публикаций'] as const;
