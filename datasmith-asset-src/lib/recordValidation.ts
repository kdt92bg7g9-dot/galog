import {parseDateStrict} from './depreciation';
import { CATEGORY_META, STATUS_META, normalizeCategory } from './categories';
import { isBookRow } from './book';
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const id=(v:unknown)=>typeof v==='string'&&/^[^\u0000-\u001f]{1,180}$/.test(v)&&!['__proto__','constructor','prototype'].includes(v);
export function validateRecord(collection:string,v:unknown):boolean{
 if(!object(v))return false;
 if(collection==='prefs')return typeof v.primaryMode==='string'&&(!('secondaryModes'in v)||Array.isArray(v.secondaryModes));
 if(!id(v.id))return false;
 if(v.recoveredAt!=null&&(typeof v.recoveredAt!=='string'||!parseDateStrict(v.recoveredAt)))return false;
 if(collection==='assets')return typeof v.name==='string'&&v.name.trim().length>0&&typeof v.category==='string'&&Object.prototype.hasOwnProperty.call(CATEGORY_META,normalizeCategory(v.category))&&typeof v.status==='string'&&Object.prototype.hasOwnProperty.call(STATUS_META,v.status)&&Number.isInteger(v.quantity)&&Number(v.quantity)>0&&typeof v.isPackage==='boolean';
 if(collection==='disposals')return id(v.assetId)&&['sell','private_transfer','donation','trade_in','lend','recycle','discard','return_refund'].includes(String(v.method))&&['draft','condition','terms','document','approve','complete'].includes(String(v.stage))&&(!v.money||object(v.money)&&Object.values(v.money).every(n=>n===null||n===undefined||typeof n==='number'&&Number.isSafeInteger(n)&&n>=0));
 if(collection==='tx')return id(v.assetId)&&id(v.disposalId)&&typeof v.occurredAt==='string'&&['income','cost','net','deposit','refund'].every(k=>typeof v[k]==='number'&&Number.isFinite(v[k]));
 if(collection==='market')return id(v.assetId)&&typeof v.price==='number'&&Number.isFinite(v.price)&&v.price>0&&typeof v.sourceLabel==='string';
 if(collection==='book')return isBookRow(v);
 if(collection==='templates')return typeof v.name==='string';
 if(collection==='xp')return typeof v.amount==='number'&&Number.isFinite(v.amount);
 if(collection==='photos')return id(v.disposalId)&&id(v.assetId)&&['image/jpeg','image/png','image/webp'].includes(String(v.mime))&&typeof v.bytes==='number'&&v.bytes>=0&&typeof v.fileName==='string';
 if(collection==='workspace')return v.type==='personal'&&typeof v.name==='string';
 return false;
}
export function validateRows(collection:string,rows:unknown):boolean{
 if(!Array.isArray(rows))return false;
 const ids=new Set<string>();return rows.every(v=>{if(!validateRecord(collection,v))return false;const key=String((v as Record<string,unknown>).id);if(ids.has(key))return false;ids.add(key);return true;});
}
export function safePhotoDataUrl(value:unknown):value is string{
 if(typeof value!=='string'||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]*={0,2}$/.test(value))return false;
 try{const body=value.slice(value.indexOf(',')+1);return body.length>0&&body.length%4===0&&atob(body).length<=5*1024*1024;}catch{return false;}
}
