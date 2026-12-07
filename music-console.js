// Loaded by the static page as a classic script, including in local HTML previews.
window.mountMusicConsole=function({capture,commit}){
  const get=id=>document.getElementById(id),panel=get('commandPanel'),input=get('mixCommand');
  const status=get('commandStatus'),mode=get('commandMode'),send=get('commandSend');
  let busy=false,available=false,probe=0;
  async function open(){
    panel.hidden=false;input.focus();
    const ticket=++probe;
    try{
      const response=await fetch('./api/v1/capabilities',{signal:AbortSignal.timeout(5000)});
      if(!response.ok)throw new Error();
      const info=await response.json();
      if(info.version!==1)throw new Error();
      if(ticket!==probe)return;
      available=true;mode.textContent=info.mode==='deepseek'?'DeepSeek 模型':'本地指令';
    }catch{
      if(ticket!==probe)return;
      available=false;mode.textContent='服务未连接';status.textContent='请从运行 Loop Room 后端的地址打开指令台。';
    }finally{send.disabled=busy||!available}
  }
  function hide(){panel.hidden=true;get('commandOpen').focus()}
  get('commandOpen').onclick=()=>panel.hidden?open():hide();
  get('commandClose').onclick=hide;
  get('commandExamples').onclick=e=>{
    if(e.target.tagName==='BUTTON'){input.value=e.target.textContent;input.focus()}
  };
  get('commandForm').onsubmit=async e=>{
    e.preventDefault();const text=input.value.trim();
    if(busy||!available||!text)return;
    busy=true;send.disabled=true;
    try{
      const {ticket,snapshot:before}=capture();
      if(!before.playing)throw new Error('请先开始演奏');
      status.textContent='正在解析指令…';
      const response=await fetch('./api/v1/interpret',{method:'POST',headers:{'Content-Type':'application/json'},
        signal:AbortSignal.timeout(26000),body:JSON.stringify({text,snapshot:before})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||'指令服务暂时不可用');
      if(data.clarification){status.textContent=data.clarification;return}
      status.textContent=commit(ticket,data.plan);
    }catch(error){status.textContent=error.message}
    finally{busy=false;send.disabled=!available}
  };
  panel.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')hide()});
};
