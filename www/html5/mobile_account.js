import {element,actionButton} from './m8_ui_helpers.js';

const label=node=>node.getAttribute('aria-label')||node.title||node.textContent.trim();

export function openMobileCatalog(ui){
  if(ui.mobileCatalog||ui.confirmation||!['inventory','shop'].includes(ui.section))return;
  const dialog=element('dialog',null,'mobile-account-catalog');
  dialog.setAttribute('aria-label',ui.section==='shop'?'Cửa hàng':'Túi đồ');
  const title=element('h2',dialog.getAttribute('aria-label'));
  const close=actionButton('Đóng',()=>dialog.close());
  const header=element('header');header.append(title,close);
  const list=element('section');dialog.append(header,list);
  document.body.append(dialog);
  dialog.addEventListener('close',()=>{dialog.remove();if(ui.mobileCatalog?.dialog===dialog)ui.mobileCatalog=null;});
  const proxy=(target,keepOpen=false)=>{
    const button=actionButton(label(target),()=>{
      if(!target.isConnected||target.disabled)return;
      if(!keepOpen)dialog.close();
      target.click();
    },{disabled:target.disabled,title:target.title});
    return button;
  };
  const refresh=()=>{
    if(!dialog.open)return;
    if(ui.confirmation||ui.disposed||!['inventory','shop'].includes(ui.section)){dialog.close();return;}
    const content=ui.host.querySelector('.m8-account-scroll');
    if(!content)return;
    const shop=ui.section==='shop',previous=list.scrollTop;
    const category=element('select');category.setAttribute('aria-label',shop?'Danh mục cửa hàng':'Ngăn túi đồ');
    const tabs=[...content.querySelectorAll(shop?'[data-testid^="shop-type-"]':'[data-testid^="bag-type-"]')];
    for(const [i,node] of tabs.entries()){
      const opt=new Option(label(node),String(i));opt.selected=node.getAttribute('aria-pressed')==='true'||node.classList.contains('is-active');category.add(opt);
    }
    category.onchange=()=>tabs[category.selectedIndex]?.click();
    list.replaceChildren(category);
    if(shop){
      const cards=content.querySelectorAll('.m84-shop-card');
      for(const card of cards){
        const article=element('article');
        article.append(element('h3',card.querySelector('.m84-shop-card-name')?.textContent));
        for(const node of card.querySelectorAll('.m81345-shop-description,.m81345-shop-card-rule,.m81345-shop-price,.m84-shop-price'))
          article.append(element('p',node.getAttribute('aria-label')||node.textContent));
        for(const node of card.querySelectorAll('button[data-testid]'))article.append(proxy(node));
        list.append(article);
      }
      if(!cards.length)list.append(element('p',content.querySelector('.m8-note')?.textContent||'Chưa có mặt hàng.'));
    }else{
      const detail=content.querySelector('.m8-account-detail:not([hidden])');
      if(detail){
        const article=element('article');
        article.append(element('h3',detail.querySelector('h3')?.textContent));
        for(const note of detail.querySelectorAll('p'))article.append(element('p',note.textContent));
        for(const node of detail.querySelectorAll('button:not([data-testid="inventory-detail-close"])')){
          // Actions with text fields must retain their native form and focus.
          if(detail.querySelector('input'))continue;
          article.append(proxy(node));
        }
        if(detail.querySelector('input'))article.append(actionButton('Mở biểu mẫu',()=>{dialog.close();detail.querySelector('input').focus();}));
        const sale=content.querySelector('[data-testid="inventory-sell"],[data-testid="inventory-economy-reconcile"]');
        if(sale)article.append(proxy(sale));
        const back=detail.querySelector('[data-testid="inventory-detail-close"]');
        if(back)article.append(actionButton('Danh sách vật phẩm',()=>back.click()));
        list.append(article);
      }else{
        const items=content.querySelectorAll('.m8-account-bag-slot[data-testid],.m84-cosmetic-card:has([data-slot-no])');
        for(const node of items){
          if(node.matches('button'))list.append(proxy(node,true));
          else{
            const article=element('article');article.append(element('h3',node.querySelector('.m84-cosmetic-name')?.textContent));
            for(const button of node.querySelectorAll('button[data-testid^="inventory-equip-"]'))article.append(proxy(button));
            list.append(article);
          }
        }
        if(!items.length)list.append(element('p','Ngăn này đang trống.'));
      }
      const more=content.querySelector('[data-testid="bag-more"]');if(more)list.append(proxy(more,true));
    }
    const pager=element('footer');
    for(const target of content.querySelectorAll('[data-testid$="page-previous"],[data-testid$="page-next"]'))pager.append(proxy(target,true));
    if(pager.childElementCount)list.append(pager);
    list.scrollTop=previous;
  };
  ui.mobileCatalog={dialog,refresh};dialog.showModal();refresh();
}
