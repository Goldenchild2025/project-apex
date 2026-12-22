// Run only under the dedicated Project Apex Help Desk Gmail account.
const APEX_MAILBOX = 'projectapexhelpdesk@gmail.com';
const APEX_QUEUE_URL = 'https://supabase.com/dashboard/project/flqxswsiescshbdzcqwj/editor';
function apexJson_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
function apexEqual_(a,b) {
  if(typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff=0; for(let i=0;i<a.length;i++) diff |= a.charCodeAt(i)^b.charCodeAt(i);
  return diff===0;
}
function apexAddress_(value) {
  const match=String(value||'').match(/<([^>]+)>/);
  return (match?match[1]:String(value||'')).trim().toLowerCase();
}
function authorizeApexMailBridge() {
  if(Session.getEffectiveUser().getEmail().toLowerCase()!==APEX_MAILBOX) throw new Error('Wrong mailbox');
  // Authorize Gmail read/send only in the dedicated support account.
  GmailApp.search('in:sent to:'+APEX_MAILBOX,0,1);
  console.log('APEX_HELPDESK_AUTHORIZED');
}
function doPost(e) {
  let lock;
  try {
    const body=JSON.parse(e?.postData?.contents||'{}');
    const props=PropertiesService.getScriptProperties();
    const secret=props.getProperty('APEX_MAIL_SECRET');
    if(!secret||secret.length<32||!apexEqual_(secret,body.secret))return apexJson_({ok:false});
    if(Session.getEffectiveUser().getEmail().toLowerCase()!==APEX_MAILBOX)return apexJson_({ok:false});
    const id=body.ticketId;
    if(typeof id!=='string'||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))||
       typeof body.receivedAt!=='string'||!Number.isFinite(Date.parse(body.receivedAt)))return apexJson_({ok:false});
    lock=LockService.getScriptLock();
    if(!lock.tryLock(10000))return apexJson_({ok:false});
    const subject='Project Apex Help Desk | New ticket '+id;
    const recent=JSON.parse(props.getProperty('APEX_RECENT_SENT')||'[]');
    if(recent.includes(id)||GmailApp.search('in:sent to:'+APEX_MAILBOX+' subject:"'+subject+'"',0,20)
       .some(t=>t.getMessages().some(m=>m.getSubject()===subject&&apexAddress_(m.getFrom())===APEX_MAILBOX&&apexAddress_(m.getTo())===APEX_MAILBOX))) {
      return apexJson_({ok:true,ticketId:id,mailbox:APEX_MAILBOX,result:'already_sent'});
    }
    GmailApp.sendEmail(APEX_MAILBOX,subject,'A new Project Apex Help Desk ticket is ready for review.\n\nTicket reference: '+id+'\nReceived: '+new Date(body.receivedAt).toISOString()+'\n\nPrivate support queue: '+APEX_QUEUE_URL);
    props.setProperty('APEX_RECENT_SENT',JSON.stringify([...recent,id].slice(-100)));
    return apexJson_({ok:true,ticketId:id,mailbox:APEX_MAILBOX,result:'sent'});
  }catch{
    // No secrets or ticket contents in responses/logs.
    return apexJson_({ok:false});
  }finally{if(lock&&lock.hasLock())lock.releaseLock();}
}
