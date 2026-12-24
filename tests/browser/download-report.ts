// Отчёт скачивается пользователем браузера; никаких внешних отправок нет.
const link=document.createElement('a');link.textContent='Скачать отчёт';link.style.cssText='display:block;color:#9cdaff;padding:10px'
link.download=document.title.replace(/[^\p{L}\p{N}]+/gu,'-')+'.txt'
link.onclick=()=>{link.href=URL.createObjectURL(new Blob([document.querySelector('#results')?.textContent??''],{type:'text/plain;charset=utf-8'}));setTimeout(()=>URL.revokeObjectURL(link.href),3000)}
document.body.insertBefore(link,document.querySelector('#results'))
