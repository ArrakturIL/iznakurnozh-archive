export interface ParagraphChange {kind:'equal'|'removed'|'added'|'changed';before:string;after:string}
const paragraphs=(body:string)=>body.replace(/\r\n/g,'\n').split(/\n[ \t]*\n+/u);
export function paragraphDiff(oldBody:string,newBody:string):ParagraphChange[]{
 const a=paragraphs(oldBody),b=paragraphs(newBody),result:ParagraphChange[]=[];
 let start=0,tail=0;
 while(start<a.length&&start<b.length&&a[start]===b[start]){result.push({kind:'equal',before:a[start],after:b[start]});start++;}
 while(tail<a.length-start&&tail<b.length-start&&a[a.length-1-tail]===b[b.length-1-tail])tail++;
 const x=a.slice(start,a.length-tail),y=b.slice(start,b.length-tail);
 function block(removed:string[],added:string[]){
  for(let i=0;i<Math.max(removed.length,added.length);i++){
   const before=removed[i]??'',after=added[i]??'';
   result.push({kind:i>=removed.length?'added':i>=added.length?'removed':'changed',before,after});
  }
 }
 // Exact LCS for normal articles; cap memory/time on hostile input.
 if((x.length+1)*(y.length+1)<=250000){
  const width=y.length+1,table=new Uint32Array((x.length+1)*width);
  for(let i=x.length-1;i>=0;i--)for(let j=y.length-1;j>=0;j--)table[i*width+j]=x[i]===y[j]?1+table[(i+1)*width+j+1]:Math.max(table[(i+1)*width+j],table[i*width+j+1]);
  let i=0,j=0,removed:string[]=[],added:string[]=[];
  while(i<x.length||j<y.length){
   if(i<x.length&&j<y.length&&x[i]===y[j]){block(removed,added);removed=[];added=[];result.push({kind:'equal',before:x[i],after:y[j]});i++;j++;}
   else if(i<x.length&&(j===y.length||table[(i+1)*width+j]>=table[i*width+j+1]))removed.push(x[i++]);
   else added.push(y[j++]);
  }
  block(removed,added);
 }else block(x,y);
 for(let i=a.length-tail;i<a.length;i++)result.push({kind:'equal',before:a[i],after:a[i]});
 return result;
}
