const DB_NAME='meu-controle-financeiro', DB_VERSION=1;
const DEFAULT_CATEGORIES=['Casa','Amor','Coisas Amor','Empréstimos','Pessoal','Investimentos','Outros'];
let db, currentDate=new Date(), transactions=[], budgets={}, activeView='home';
const $=id=>document.getElementById(id);
const money=n=>Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const dateISO=d=>{const x=new Date(d);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`};
const monthKey=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;

function addMonths(dateStr, months) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1 + months, d, 12, 0, 0);
  if (dt.getDate() !== d) dt.setDate(0);
  return dateISO(dt);
}

function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,DB_VERSION);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('transactions')){const s=d.createObjectStore('transactions',{keyPath:'id',autoIncrement:true});s.createIndex('date','date')}if(!d.objectStoreNames.contains('settings'))d.createObjectStore('settings',{keyPath:'key'});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function request(store,mode,fn){return new Promise((resolve,reject)=>{const tx=db.transaction(store,mode),r=fn(tx.objectStore(store));tx.oncomplete=()=>resolve(r?.result);tx.onerror=()=>reject(tx.error)})}
async function getAll(){return request('transactions','readonly',s=>s.getAll())}
async function saveSetting(key,value){return request('settings','readwrite',s=>s.put({key,value}))}
async function getSetting(key,fallback){const x=await request('settings','readonly',s=>s.get(key));return x?x.value:fallback}
function monthTransactions(){const k=monthKey(currentDate);return transactions.filter(t=>t.date?.startsWith(k))}
function statusText(t){if(t.status==='paid')return t.type==='income'?'Recebido':'Pago';if(t.status==='pending'&&t.date<dateISO(new Date()))return 'Atrasado';return 'Pendente'}
function computedStatus(t){return t.status==='pending'&&t.type==='expense'&&t.date<dateISO(new Date())?'overdue':t.status}
function monthLabel(){ $('monthLabel').textContent=new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric'}).format(currentDate)}

function render(){
  monthLabel();const list=monthTransactions();const incomes=list.filter(t=>t.type==='income').reduce((a,t)=>a+t.amount,0);
  const expenses=list.filter(t=>t.type==='expense').reduce((a,t)=>a+t.amount,0);
  const paid=list.filter(t=>t.type==='expense'&&t.status==='paid').reduce((a,t)=>a+t.amount,0);
  const pending=list.filter(t=>t.type==='expense'&&t.status!=='paid').reduce((a,t)=>a+t.amount,0);
  const saved=list.filter(t=>t.type==='saving').reduce((a,t)=>a+t.amount,0);
  $('balance').textContent=money(incomes-list.filter(t=>t.type==='expense'&&t.status==='paid').reduce((a,t)=>a+t.amount,0)-saved);$('income').textContent=money(incomes);$('expense').textContent=money(expenses);$('paid').textContent=money(paid);$('pending').textContent=money(pending);$('saved').textContent=money(saved);
  const totalBudget=Object.values(budgets).reduce((a,n)=>a+Number(n||0),0);
  $('remaining').textContent=totalBudget?money(totalBudget-expenses):'Não definido';
  renderTransactions(list);renderBudgets(list);
}

function renderTransactions(list){
  const type=$('typeFilter').value,status=$('statusFilter').value;
  const filtered=list.filter(t=>(type==='all'||t.type===type)&&(status==='all'||computedStatus(t)===status));
  $('transactionList').innerHTML=filtered.length?filtered.sort((a,b)=>b.date.localeCompare(a.date)).map(t=>{
    let badge = '';
    if (t.installmentLabel) badge = `<span class="tag-badge">${escapeHTML(t.installmentLabel)}</span>`;
    else if (t.repeatType === 'fixed') badge = `<span class="tag-badge fixed-badge">Fixo</span>`;
    return `<button class="transaction" data-edit="${t.id}"><span class="tx-icon">${t.type==='income'?'↙':t.type==='saving'?'◆':'↗'}</span><span class="tx-info"><strong>${escapeHTML(t.description)} ${badge}</strong><small>${escapeHTML(t.category)} · ${formatDate(t.date)} · ${statusText(t)}</small></span><span class="tx-value ${t.type==='income'?'positive':''}">${t.type==='income'?'+':'−'} ${money(t.amount)}<small>Toque para editar</small></span></button>`;
  }).join(''):'<div class="empty">Nenhum lançamento encontrado neste mês.</div>';
}

function renderBudgets(list){
  const expenses=list.filter(t=>t.type==='expense');
  const cats=[...new Set([...DEFAULT_CATEGORIES,...expenses.map(t=>t.category),...Object.keys(budgets)])].filter(c=>Number(budgets[c])>0);
  $('budgetList').innerHTML=cats.length?cats.map(c=>{const spent=expenses.filter(t=>t.category===c).reduce((a,t)=>a+t.amount,0),limit=Number(budgets[c]),pct=limit?spent/limit*100:0;return `<div class="budget-item"><div class="budget-line"><strong>${escapeHTML(c)}</strong><span>${money(spent)} / ${money(limit)}</span></div><div class="progress"><i class="${pct>=100?'over':pct>=80?'warn':''}" style="width:${Math.min(100,pct)}%"></i></div></div>`}).join(''):'<div class="empty">Nenhum orçamento definido. Acesse Planejamento para começar.</div>';
}

function escapeHTML(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function formatDate(s){return new Date(s+'T12:00:00').toLocaleDateString('pt-BR')}
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),2300)}
function fillCategories(selected){$('category').innerHTML=DEFAULT_CATEGORIES.map(c=>`<option ${c===selected?'selected':''}>${c}</option>`).join('')}

function toggleRecurrenceUI() {
  const isSaving = $('entryType').value === 'saving';$('statusRow').classList.toggle('hidden', isSaving);
  if ($('recurrenceBox'))$('recurrenceBox').classList.toggle('hidden', isSaving);
  
  const rep = $('repeatType') ?$('repeatType').value : 'none';
  if ($('installmentFields'))$('installmentFields').classList.toggle('hidden', rep !== 'installment');
  if ($('fixedFields'))$('fixedFields').classList.toggle('hidden', rep !== 'fixed');
}
function openNew(){
  $('transactionForm').reset();
  $('transactionId').value='';
  if ($('groupId')) $('groupId').value='';
  $('dialogTitle').textContent='Adicionar lançamento';
  $('deleteBtn').classList.add('hidden');
  $('entryDate').value=dateISO(currentDate);
  fillCategories('Pessoal');
  if ($('repeatType')) { $('repeatType').value = 'none'; $('repeatType').disabled = false; }
  toggleRecurrenceUI();
  $('transactionDialog').showModal();
}

function editTransaction(id){
  const t=transactions.find(x=>x.id===Number(id));
  if(!t)return;
  $('transactionForm').reset();
  $('transactionId').value=t.id;
  if ($('groupId')) $('groupId').value=t.groupId || '';
  $('dialogTitle').textContent='Editar lançamento';
  $('entryType').value=t.type;
  $('description').value=t.description;
  $('amount').value=String(t.amount).replace('.',',');
  $('entryDate').value=t.date;
  fillCategories(t.category);
  $('status').value=t.status;
  $('payment').value=t.payment||'Pix';
  $('notes').value=t.notes||'';
  if ($('repeatType')) {
    $('repeatType').value = t.repeatType || 'none';
    $('repeatType').disabled = Boolean(t.groupId);
  }
  toggleRecurrenceUI();
  if ($('installmentFields')) $('installmentFields').classList.add('hidden');
  if ($('fixedFields')) $('fixedFields').classList.add('hidden');
  $('deleteBtn').classList.remove('hidden');
  $('transactionDialog').showModal();
}

function parseAmount(v){return Number(String(v).trim().replace(/\./g,'').replace(',','.'))}

async function submitTransaction(e){
  e.preventDefault();
  const amount=parseAmount($('amount').value);
  if(!Number.isFinite(amount)||amount<=0){toast('Informe um valor válido.');return}
  
  const id=$('transactionId').value;
  const groupId=$('groupId') ? $('groupId').value : '';
  const baseItem={
    type:$('entryType').value,
    description:$('description').value.trim(),
    amount,
    date:$('entryDate').value,
    category:$('category').value,
    status:$('status').value,
    payment:$('payment').value,
    notes:$('notes').value.trim()
  };
  if(!baseItem.description||!baseItem.date)return;

  if(id){
    const existing = transactions.find(x => x.id === Number(id));
    baseItem.id = Number(id);
    if (existing) {
      baseItem.groupId = existing.groupId;
      baseItem.repeatType = existing.repeatType;
      baseItem.installmentLabel = existing.installmentLabel;
    }

    if (groupId && confirm('Este lançamento faz parte de uma série (fixa ou parcelada). Clique em OK para aplicar as alterações neste e nos próximos meses, ou Cancelar para alterar apenas este mês.')) {
      const futureItems = transactions.filter(t => t.groupId === groupId && t.date >= existing.date);
      for (const f of futureItems) {
        const updated = { ...f, type: baseItem.type, description: baseItem.description, amount: baseItem.amount, category: baseItem.category, payment: baseItem.payment, notes: baseItem.notes };
        if (f.id === Number(id)) { updated.status = baseItem.status; updated.date = baseItem.date; }
        await request('transactions', 'readwrite', s => s.put(updated));
      }
    } else {
      await request('transactions', 'readwrite', s => s.put(baseItem));
    }
  } else {
    const rep = ($('repeatType') && baseItem.type !== 'saving') ? $('repeatType').value : 'none';
    if (rep === 'installment') {
      const count = Math.max(2, Math.min(120, Number($('installmentsCount')?.value) || 2));
      const calc = $('installmentCalc')?.value || 'each';
      const eachAmount = calc === 'total' ? Number((amount / count).toFixed(2)) : amount;
      const newGroupId = 'grp_' + Date.now();
      for (let i = 0; i < count; i++) {
        await request('transactions', 'readwrite', s => s.add({
          ...baseItem,
          amount: eachAmount,
          date: addMonths(baseItem.date, i),
          status: i === 0 ? baseItem.status : 'pending',
          groupId: newGroupId,
          repeatType: 'installment',
          installmentLabel: `${i + 1}/${count}`
        }));
      }
    } else if (rep === 'fixed') {
      const months = Number($('fixedMonths')?.value) || 12;
      const newGroupId = 'grp_' + Date.now();
      for (let i = 0; i < months; i++) {
        await request('transactions', 'readwrite', s => s.add({
          ...baseItem,
          date: addMonths(baseItem.date, i),
          status: i === 0 ? baseItem.status : 'pending',
          groupId: newGroupId,
          repeatType: 'fixed'
        }));
      }
    } else {
      await request('transactions', 'readwrite', s => s.add(baseItem));
    }
  }

  $('transactionDialog').close();
  await refresh();
  toast('Lançamento salvo.');
}

async function deleteCurrent(){
  const id=Number($('transactionId').value);
  if(!id)return;
  const existing = transactions.find(x => x.id === id);
  
  if (existing && existing.groupId) {
    if (confirm('Este lançamento faz parte de uma série (fixa ou parcelada). Clique em OK para excluir ESTE E TODOS OS PRÓXIMOS meses, ou Cancelar para excluir APENAS ESTE lançamento.')) {
      const toDelete = transactions.filter(t => t.groupId === existing.groupId && t.date >= existing.date);
      for (const item of toDelete) {
        await request('transactions', 'readwrite', s => s.delete(item.id));
      }
      $('transactionDialog').close();
      await refresh();
      toast('Série futura excluída.');
      return;
    }
  } else {
    if (!confirm('Excluir este lançamento?')) return;
  }

  await request('transactions','readwrite',s=>s.delete(id));
  $('transactionDialog').close();
  await refresh();
  toast('Lançamento excluído.');
}

function openPlanning(){const host=$('budgetInputs');host.innerHTML=DEFAULT_CATEGORIES.map(c=>`<label class="budget-input"><span>${c}</span><input data-budget="${c}" inputmode="decimal" placeholder="0,00" value="${budgets[c]?String(budgets[c]).replace('.',','):''}"></label>`).join('');$('planningDialog').showModal()}
async function savePlanning(e){e.preventDefault();const next={};document.querySelectorAll('[data-budget]').forEach(i=>{const v=i.value.trim()?parseAmount(i.value):0;if(v>0)next[i.dataset.budget]=v});budgets=next;await saveSetting('budgets',budgets);$('planningDialog').close();render();toast('Orçamento atualizado.')}
async function refresh(){transactions=await getAll();render()}
function download(name,content,type){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
async function exportBackup(){const payload={app:'Meu Controle Financeiro',version:1,exportedAt:new Date().toISOString(),transactions,budgets};download('meu-controle-backup.json',JSON.stringify(payload,null,2),'application/json');toast('Backup preparado.')}
async function restoreBackup(file){try{const data=JSON.parse(await file.text());if(!Array.isArray(data.transactions))throw Error('Arquivo inválido');if(!confirm('A restauração substituirá os lançamentos atuais. Continuar?'))return;await request('transactions','readwrite',s=>s.clear());for(const t of data.transactions){const copy={...t};delete copy.id;await request('transactions','readwrite',s=>s.add(copy))}budgets=data.budgets||{};await saveSetting('budgets',budgets);await refresh();toast('Backup restaurado.')}catch(e){toast('Não foi possível restaurar este arquivo.')}}
function exportCSV(){const rows=[['Tipo','Descrição','Valor','Data','Categoria','Status','Pagamento','Observações'],...transactions.map(t=>[t.type,t.description,t.amount.toFixed(2),t.date,t.category,t.status,t.payment||'',t.notes||''])];const csv=rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(';')).join('\n');download('lancamentos.csv','\ufeff'+csv,'text/csv;charset=utf-8');}

function bind(){
  $('prevMonth').onclick=()=>{currentDate.setMonth(currentDate.getMonth()-1);render()};$('nextMonth').onclick=()=>{currentDate.setMonth(currentDate.getMonth()+1);render()};
  $('addBtn').onclick=openNew;$('closeDialog').onclick=()=>$('transactionDialog').close();$('transactionForm').onsubmit=submitTransaction;$('deleteBtn').onclick=deleteCurrent;
  $('typeFilter').onchange=()=>renderTransactions(monthTransactions());$('statusFilter').onchange=()=>renderTransactions(monthTransactions());
  $('transactionList').onclick=e=>{const b=e.target.closest('[data-edit]');if(b)editTransaction(b.dataset.edit)};
  $('allTransactions').onclick=()=>{$('typeFilter').value='all';$('statusFilter').value='all';renderTransactions(monthTransactions())};
  $('closePlanning').onclick=()=>$('planningDialog').close();$('planningForm').onsubmit=savePlanning;
  $('closeSettings').onclick=()=>$('settingsDialog').close();$('exportBtn').onclick=exportBackup;$('backupBtn').onclick=exportBackup;$('csvBtn').onclick=exportCSV;
  $('restoreInput').onchange=e=>e.target.files[0]&&restoreBackup(e.target.files[0]);$('manageBudgetBtn').onclick=()=>{$('settingsDialog').close();openPlanning()};
  document.querySelectorAll('.nav-item').forEach(b=>b.onclick=()=>{document.querySelectorAll('.nav-item').forEach(x=>x.classList.remove('active'));b.classList.add('active');if(b.dataset.tab==='planning')openPlanning();else if(b.dataset.tab==='settings')$('settingsDialog').showModal();else if(b.dataset.tab==='transactions'){$('typeFilter').value='all';$('statusFilter').value='all';renderTransactions(monthTransactions())}else render()});
  $('entryType').onchange=toggleRecurrenceUI;
  if ($('repeatType')) $('repeatType').onchange=toggleRecurrenceUI;
}

(async function init(){try{db=await openDB();budgets=await getSetting('budgets',{});bind();await refresh();if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});}catch(e){console.error(e);toast('Erro ao iniciar o banco local.')}})();

function openNew(){
  $('transactionForm').reset();$('transaction
