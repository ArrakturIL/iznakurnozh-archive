const formatter=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
export function formatRuDate(value:string):string{
 const date=new Date(value);return Number.isNaN(date.getTime())?value:formatter.format(date).replace(/\s*г\.$/u,'');
}
