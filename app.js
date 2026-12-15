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
  $('transactionForm').reset();$('transactionId').value='';
  if ($('groupId')) $('groupId').value='';$('dialogTitle').textContent='Adicionar lançamento';
  $('deleteBtn').classList.add('hidden');$('entryDate').value=dateISO(currentDate);
  fillCategories('Pessoal');
  if ($('repeatType')) { $('repeatType').value = 'none';$('repeatType').disabled = false; }
  toggleRecurrenceUI();
  $('transactionDialog').showModal();
}

function editTransaction(id){
  const t=transactions.find(x=>x.id===Number(id));
  if(!t)return;
  $('transactionForm').reset();$('transactionId').value=t.id;
  if ($('groupId')) $('groupId').value=t.groupId \vert{}\vert{} '';$('dialogTitle').textContent='Editar lançamento';
  $('entryType').value=t.type;
  $('description').value=t.description;
  $('amount').value=String(t.amount).replace('.',',');$('entryDate').value=t.date;
  fillCategories(t.category);
  $('status').value=t.status;
  $('payment').value=t.payment\vert{}\vert{}'Pix';$('notes').value=t.notes||'';
  if ($('repeatType')) {
    $('repeatType').value = t.repeatType \vert{}\vert{} 'none';$('repeatType').disabled = Boolean(t.groupId);
  }
  toggleRecurrenceUI();
  if ($('installmentFields'))$('installmentFields').classList.add('hidden');
  if ($('fixedFields'))$('fixedFields').classList.add('hidden');
  $('deleteBtn').classList.remove('hidden');$('transactionDialog').showModal();
}

function parseAmount(v){return Number(String(v).trim().replace(/\./g,'').replace(',','.'))}

async function submitTransaction(e){
  e.preventDefault();
  const amount=parseAmount($('amount').value);
  if(!Number.isFinite(amount)||amount<=0){toast('Informe um valor válido.');return}
  
  const id=$('transactionId').value;
  const groupId=$('groupId') ?$('groupId').value : '';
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

    if (groupId && confirm('Este lançamento faz parte de uma série (fixa ou parcelada).\nClique em OK para aplicar as alterações neste e nos próximos meses, ou Cancelar para alterar apenas este mês.')) {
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
    const rep = ($('repeatType') && baseItem.type !== 'saving') ?$('repeatType').value : 'none';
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
