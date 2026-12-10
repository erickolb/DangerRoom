function wantedVariantPrompt(editions) {
  return new Promise(resolve=>{
    const dialog=document.createElement('dialog');
    dialog.setAttribute('aria-labelledby','wanted-variant-title');
    dialog.innerHTML='<h2 id="wanted-variant-title">Keep the other covers on your Want List?</h2><p>Your comic was added to the collection. These other covers of the same issue are still on your Want List:</p><ul></ul><div class="actions"><button type="button" data-keep>Keep on Want List</button><button type="button" class="quiet" data-remove>Remove from Want List</button></div>';
    for(const edition of editions){const item=document.createElement('li');item.textContent=edition.name;dialog.querySelector('ul').append(item);}
    let remove=false;
    dialog.querySelector('[data-keep]').onclick=()=>dialog.close();
    dialog.querySelector('[data-remove]').onclick=()=>{remove=true;dialog.close();};
    dialog.addEventListener('close',()=>{dialog.remove();resolve(remove);},{once:true});
    document.body.append(dialog);dialog.showModal();dialog.querySelector('[data-keep]').focus();
  });
}
export async function resolveOtherWants(ctx,editionKey,prompt=wantedVariantPrompt) {
  const others=ctx.editions.filter(e=>e.key!==editionKey && e.wanted);
  if(!others.length || !await prompt(others))return;
  for(const edition of others){
    await ctx.api(`/wants/${ctx.issue.id}/${edition.key}`,{method:'DELETE'});
    edition.wanted=false;
  }
}
