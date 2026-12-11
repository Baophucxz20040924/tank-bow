import {element,actionButton} from './m8_ui_helpers.js';
import {selectedPrimaryTank} from './m8_meta_state.js';
import {sharedWaitingRoom} from './m81337_rooms_ui.js';
import {hallRoomAppearance} from './m84_flow.js';
import {createMobileDetails} from './mobile_details.js';

const panels=[
  ['garage','Xe và trang phục'],['inventory','Túi đồ'],['crystals','Tinh thể'],['shop','Cửa hàng'],
  ['profile','Hồ sơ'],['companions','Trợ thủ'],['military','Quân hàm'],['mailbox','Hòm thư'],
  ['leaderboard','Bảng xếp hạng'],['guild','Bang hội']
];

export class MobileLobby {
  constructor(ui){
    this.ui=ui;
    this.media=matchMedia('(pointer: coarse), (max-width: 700px)');
    const code=new URL(location.href).searchParams.get('room');
    this.inviteCode=/^[0-9]{6}$/.test(code||'')?code:null;
    this.page=element('section',null,'mobile-page');this.page.id='mobile-lobby';
    this.bar=element('nav',null,'mobile-panel-bar');
    this.back=actionButton('Quay lại',()=>this.goBack());
    this.zoom=actionButton('',()=>{this.overview=!this.overview;this.refresh();});
    this.inspector=createMobileDetails(ui.content);
    this.catalog=actionButton('Danh sách',()=>ui.controller?.openMobileCatalog());
    this.bar.append(this.back,this.catalog,this.inspector.button,this.zoom);
    ui.host.append(this.page,this.bar);
    this.mediaChanged=()=>this.refresh();
    this.media.addEventListener('change',this.mediaChanged);
    this.keyboardResize=()=>ui.host.style.setProperty('--mobile-visible-height',(window.visualViewport?.height||innerHeight)+'px');
    window.visualViewport?.addEventListener('resize',this.keyboardResize);this.keyboardResize();
  }
  dispose(){this.inspector.dispose();this.media.removeEventListener('change',this.mediaChanged);window.visualViewport?.removeEventListener('resize',this.keyboardResize);}
  get dashboard(){
    const {screen,state}=this.ui;
    return !this.details&&(screen==='lobby'||screen==='hall'&&this.ui.hallKind!=='ranked'||
      screen==='room'&&!!sharedWaitingRoom(state));
  }
  nativeSize(){return this.media.matches&&!this.overview&&!this.dashboard&&!['boot','login','loading'].includes(this.ui.screen);}
  refresh(){this.key='';this.ui.resize();this.update();}
  showDetails(callback){
    this.details=true;this.overview=false;this.refresh();callback?.();
    requestAnimationFrame(()=>{
      const panel=this.ui.content.querySelector('[role=dialog] .m81-native-panel');
      panel?.scrollIntoView({block:'start',inline:'center'});
    });
  }
  goBack(){
    const ui=this.ui;
    const dialog=ui.content.querySelector('[role=dialog]');
    if(dialog){const close=dialog.querySelector('.m81-native-panel-close');if(close){close.click();return;}}
    if(this.details){this.details=false;this.refresh();return;}
    if(ui.screen==='selecting'){this.overview=!this.overview;this.refresh();return;}
    if(ui.screen==='room'){ui.exit.click();return;}
    ui.navigate('lobby');
  }
  acceptLink(){
    const ui=this.ui,s=ui.state;
    if(!this.inviteCode||s?.phase!=='ready')return;
    if(s.play.phase==='room'&&String(s.play.room?.roomId)===this.inviteCode){
      this.inviteCode=null;
      const url=new URL(location.href);url.searchParams.delete('room');history.replaceState(history.state,'',url);return;
    }
    if(s.play.phase!=='lobby'||s.play.busy||!s.multiplayer?.received||this.attempt===ui.client.generation)return;
    this.attempt=ui.client.generation;
    const code=this.inviteCode;
    queueMicrotask(()=>{if(this.attempt===ui.client.generation&&ui.state.phase==='ready'&&ui.state.play.phase==='lobby')
      ui.run(()=>ui.client.joinRoomCode(code));});
  }
  update(){
    const ui=this.ui,s=ui.state;
    this.inspector.setContent(ui.content);
    this.acceptLink();
    if(this.lastScreen!==ui.screen){
      this.details=false;this.overview=false;this.lastScreen=ui.screen;this.key='';
      ui.viewport.scrollTo(0,0);this.page.scrollTo(0,0);ui.resize();
    }
    const mode=!this.media.matches?'desktop':ui.screen==='login'?'login':this.dashboard?'dashboard':
      ['loading','boot'].includes(ui.screen)?'loading':'panel';
    ui.host.dataset.mobile=mode;
    const invite=ui.roomInvitations.root,inviteParent=mode==='desktop'?ui.stage:ui.host;
    if(invite.parentElement!==inviteParent)inviteParent.append(invite);
    this.zoom.textContent=this.overview?'Phóng to':'Toàn cảnh';
    this.back.hidden=ui.screen==='selecting';
    this.bar.hidden=mode!=='panel';this.page.hidden=mode!=='dashboard';
    this.inspector.refresh(mode==='panel');
    this.catalog.hidden=mode!=='panel'||!['inventory','shop'].includes(ui.screen);
    if(mode!=='dashboard'||!s)return;
    const room=sharedWaitingRoom(s),tank=selectedPrimaryTank(s.meta);
    const key=JSON.stringify([ui.screen,ui.hallKind,s.phase,s.play.busy,s.play.rooms,s.play.hallReceived,
      room,s.meta.character.name,tank?.tankId,tank?.level,s.mailbox?.unread,s.multiplayer?.queue.active]);
    if(this.key===key)return;this.key=key;
    const body=element('div',null,'mobile-body');
    const button=(label,fn,primary=false,disabled=false)=>actionButton(label,fn,{className:primary?'primary':'',disabled});
    const nav=(dest,label)=>button(label,()=>ui.navigate(dest));
    const proxy=(target,label,primary=false)=>button(label||target?.getAttribute('aria-label'),()=>target?.click(),primary,!target||target.disabled);
    if(ui.screen==='lobby'){
      const hero=element('header',null,'mobile-hero');
      const name=element('div');name.append(element('p',s.meta.character.name),element('h1',ui.assets.tankName(tank?.tankId)));
      hero.append(name,ui.assets.portraitForTank(tank,{size:100,animate:false}));body.append(hero);
      const modes=element('div',null,'mobile-grid');
      modes.append(button('Đấu trường PK',()=>{ui.hallKind='normal';ui.navigate('hall');},true),
        button('Đấu xếp hạng',()=>{ui.hallKind='ranked';ui.navigate('hall');}),nav('pve','PvE đơn'),nav('worldboss','Boss thế giới'));
      body.append(modes,element('h2','Nhân vật và cộng đồng'));
      const menu=element('div',null,'mobile-grid');
      for(const [id,label] of panels)menu.append(nav(id,id==='mailbox'&&s.mailbox?.unread?label+' ('+s.mailbox.unread+')':label));
      menu.append(button('Cài đặt',()=>ui.showSettings()),proxy(ui.exit,'Đăng xuất'));body.append(menu);
      const install=element('div');install.dataset.pwaActions='';body.append(install);
    }else if(ui.screen==='hall'){
      body.append(element('h1','Đấu trường PK'));
      const actions=element('div',null,'mobile-grid');
      actions.append(button('Tạo phòng',()=>this.showDetails(()=>ui.createButton.click()),true,ui.createButton.disabled),
        button('Nhập mã phòng',()=>this.showDetails(()=>ui.findButton.click()),false,ui.findButton.disabled),
        proxy(ui.quickJoin,'Gia nhập nhanh'),proxy(ui.hallRefresh,'Làm mới'));
      body.append(actions,element('h2','Phòng đang mở'));
      for(const room of s.play.rooms){
        const {joinable}=hallRoomAppearance(room);
        body.append(button((room.name||'Phòng '+room.roomId)+' · '+room.playerCount+'/'+room.maxPlayers,
          ()=>ui.run(()=>ui.client.joinRoom(room.roomId)),false,!joinable||s.multiplayer?.queue.active||!!s.play.busy));
      }
      if(!s.play.rooms.length)body.append(element('p',s.play.hallReceived?'Chưa có phòng.':'Đang tải danh sách phòng…'));
      body.append(nav('lobby','Về sảnh'));
    }else{
      body.append(element('h1','Phòng '+room.code));
      const self=room.seats.find(seat=>seat.kind==='human'&&seat.account_id===s.accountId);
      const teams=element('div',null,'mobile-teams');
      for(const camp of [1,2]){
        const team=element('section');team.dataset.camp=String(camp);
        team.append(element('h2','Phe '+camp+(self?.camp===camp?' · Bạn':'')));
        for(const seat of room.seats.filter(x=>x.camp===camp)){
          if(seat.kind==='empty')continue;
          const row=element('p',seat.name||'Bot');
          if(seat.kind!=='empty')row.append(element('small',[
            seat.kind==='bot'?'Bot':seat.account_id===s.accountId?'Bạn':'',
            ui.assets.tankName(seat.tank_id),seat.ready?'Sẵn sàng':''].filter(Boolean).join(' · ')));
          team.append(row);
        }
        const empty=room.seats.filter(seat=>seat.camp===camp&&seat.kind==='empty');
        if(empty.length){
          team.append(element('p',empty.length+' ghế trống'));
          const add=ui.content.querySelector('[data-testid="room-add-bot-'+empty[0].slot+'"]');
          if(add)team.append(proxy(add,'Thêm bot phe '+camp));
        }
        teams.append(team);
      }
      body.append(teams);
      const actions=element('div',null,'mobile-grid');
      for(const target of [ui.readyButton,ui.startButton,ui.ownerCancel])if(target&&!target.hidden)actions.append(proxy(target,null,true));
      actions.append(proxy(ui.changeCamp,'Đổi phe'),nav('garage','Chọn xe'),
        button('Mời bằng liên kết',()=>this.share(room.code)),button('Sao chép mã',()=>this.copy(room.code)),
        button('Quản lý phòng',()=>this.showDetails()),proxy(ui.roomClose,'Rời phòng'));
      body.append(actions);
    }
    this.page.replaceChildren(body);
  }
  async copy(value){
    try{await navigator.clipboard.writeText(value);this.ui.status.hidden=false;this.ui.status.textContent='Đã sao chép';}
    catch{window.prompt('Sao chép',value);}
  }
  async share(code){
    const url=new URL('./',location.href);url.searchParams.set('room',code);
    if(navigator.share){try{await navigator.share({title:'Bang Bang · Phòng '+code,url:url.href});return;}
      catch(error){if(error.name==='AbortError')return;}}
    return this.copy(url.href);
  }
}
