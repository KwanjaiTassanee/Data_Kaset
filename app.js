/* =========================================================
 *  ⚙️  ตั้งค่าก่อนใช้งาน
 *  วาง Web App URL ที่ได้จากการ Deploy Apps Script (ลงท้าย /exec)
 *  ถ้าตั้ง SECRET_TOKEN ใน Code.gs ให้ใส่ค่าเดียวกันที่ TOKEN
 * ========================================================= */
const CONFIG = {
  SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbxhDMHjs8RsVBJqi-9ke_nfKwE8fo6cOgzh4Jq9BLU_cMmC0BUdoDj1McG86n7Ftedh/exec',   // เช่น https://script.google.com/macros/s/AKfyc.../exec
  TOKEN: ''
};

/* รายการอาชีพ (แก้ที่นี่ได้ — ควรตรงกับ OCCUPATIONS ใน Code.gs)
   จังหวัด/อำเภอ/ตำบล ใช้ข้อมูลจาก thai-geo.js (ตัวแปร GEO) */
const OCCUPATIONS = ['กล้วยหอมทอง', 'กุ้งก้ามกราม', 'ข้าวสังข์หยด', 'พริก', 'พลู', 'มะพร้าวน้ำหอม', 'อื่น ๆ'];

/** เรียงอาชีพตามตัวอักษรไทย โดยคง "อื่น ๆ" ไว้ท้ายสุด */
function sortOcc(list) {
  const other = list.filter(x => x === 'อื่น ๆ');
  const rest = list.filter(x => x !== 'อื่น ๆ').sort((a, b) => a.localeCompare(b, 'th'));
  return rest.concat(other);
}

let RECORDS = [];
let EDIT_NO = null;        // ลำดับที่ที่กำลังแก้ไข (null = โหมดเพิ่มใหม่)
let PAGE = 1;              // หน้าปัจจุบันของตาราง
const PAGE_SIZE = 10;      // จำนวนรายชื่อต่อหน้า

// ==================== เติมตัวเลือก dropdown ====================
setOptions('province', Object.keys(GEO), '— เลือก —');
setOptions('amphoe', [], '— เลือก —');
setOptions('tambon', [], '— เลือก —');
fill('mainOcc', sortOcc(OCCUPATIONS));
fill('subOcc',  sortOcc(OCCUPATIONS));


/** ล้างแล้วสร้างตัวเลือกใหม่ พร้อม placeholder */
function setOptions(id, arr, placeholder) {
  const s = document.getElementById(id);
  s.innerHTML = '';
  const p = document.createElement('option');
  p.value = ''; p.textContent = placeholder; s.appendChild(p);
  arr.forEach(v => { const op = document.createElement('option'); op.value = v; op.textContent = v; s.appendChild(op); });
}

/** เติมตัวเลือกต่อท้าย (ใช้กับ select ที่มี placeholder ใน HTML แล้ว) */
function fill(id, arr) {
  const s = document.getElementById(id);
  arr.forEach(v => { const op = document.createElement('option'); op.value = v; op.textContent = v; s.appendChild(op); });
}

// จังหวัด → อำเภอ → ตำบล (อัตโนมัติ)
function onProvince() {
  const prov = document.getElementById('province').value;
  const amps = (prov && GEO[prov]) ? Object.keys(GEO[prov]) : [];
  setOptions('amphoe', amps, '— เลือก —');
  setOptions('tambon', [], '— เลือก —');
}

function onAmphoe() {
  const prov = document.getElementById('province').value;
  const amp = document.getElementById('amphoe').value;
  const tams = (prov && amp && GEO[prov] && GEO[prov][amp]) ? GEO[prov][amp] : [];
  setOptions('tambon', tams, '— เลือก —');
}

// ==================== ฟอร์ม ====================
function val(id) { return document.getElementById(id).value.trim(); }

function toggleOther(which) {
  const sel = document.getElementById(which + 'Occ').value;
  document.getElementById(which + 'Other-wrap').classList.toggle('hidden', sel !== 'อื่น ๆ');
}

/** รายได้ = ราคาต่อกิโล × ปริมาณ (เมื่อกรอกครบทั้งสองช่อง) */
function calcIncome(which) {
  const price = val(which + 'PricePerKg').replace(/,/g, '');
  const qty   = val(which + 'QtyKg').replace(/,/g, '');
  const auto  = document.getElementById(which + 'Auto');
  if (price !== '' && qty !== '' && !isNaN(price) && !isNaN(qty)) {
    document.getElementById(which + 'Income').value = Number(price) * Number(qty);
    if (auto) auto.textContent = '· คำนวณอัตโนมัติ';
  } else if (auto) {
    auto.textContent = '';
  }
}

function switchTab(t) {
  document.getElementById('tab-form').classList.toggle('active', t === 'form');
  document.getElementById('tab-data').classList.toggle('active', t === 'data');
  document.getElementById('page-form').classList.toggle('hidden', t !== 'form');
  document.getElementById('page-data').classList.toggle('hidden', t !== 'data');
  if (t === 'data') loadData();
}

function save() {
  const name = val('name');
  if (!name) { toast('กรุณากรอกชื่อ - สกุล', true); document.getElementById('name').focus(); return; }

  const mainOcc = val('mainOcc') === 'อื่น ๆ' ? (val('mainOther') || 'อื่น ๆ') : val('mainOcc');
  const subOcc  = val('subOcc')  === 'อื่น ๆ' ? (val('subOther')  || 'อื่น ๆ') : val('subOcc');

  const data = {
    token: CONFIG.TOKEN,
    name, houseNo: val('houseNo'), moo: val('moo'),
    province: val('province'), amphoe: val('amphoe'), tambon: val('tambon'), phone: val('phone'),
    mainOcc, mainAreaRai: val('mainAreaRai'), mainAreaNgan: val('mainAreaNgan'), mainAreaWa: val('mainAreaWa'),
    mainPricePerKg: val('mainPricePerKg'), mainQtyKg: val('mainQtyKg'),
    mainIncome: val('mainIncome'), mainCost: val('mainCost'), targetIncome: val('targetIncome'),
    subOcc, subAreaRai: val('subAreaRai'), subAreaNgan: val('subAreaNgan'), subAreaWa: val('subAreaWa'),
    subPricePerKg: val('subPricePerKg'), subQtyKg: val('subQtyKg'),
    subIncome: val('subIncome'), subCost: val('subCost'), actualIncome: val('actualIncome'),
    note: val('note')
  };
  const editing = EDIT_NO !== null;
  if (editing) { data.action = 'update'; data.no = EDIT_NO; }

  const btn = document.getElementById('saveBtn');
  const normalLabel = editing ? '✔️ อัปเดตข้อมูล' : '💾 บันทึกข้อมูล';
  btn.disabled = true; btn.innerHTML = '<span class="spin"></span>' + (editing ? 'กำลังอัปเดต…' : 'กำลังบันทึก…');

  fetch(CONFIG.SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(data)
  })
    .then(r => r.json())
    .then(res => {
      btn.disabled = false; btn.textContent = normalLabel;
      if (res && res.ok) {
        if (editing) {
          toast('อัปเดตสำเร็จ (ลำดับที่ ' + res.no + ')');
          cancelEdit();              // ออกจากโหมดแก้ไข + ล้างฟอร์ม
          switchTab('data');         // กลับไปหน้าสรุป + โหลดข้อมูลใหม่
        } else {
          toast('บันทึกสำเร็จ (ลำดับที่ ' + res.no + ')');
          clearForm();
        }
      } else toast('เกิดข้อผิดพลาด: ' + (res && res.error || 'ไม่ทราบสาเหตุ'), true);
    })
    .catch(e => {
      btn.disabled = false; btn.textContent = normalLabel;
      toast((editing ? 'อัปเดต' : 'บันทึก') + 'ไม่สำเร็จ: ' + e.message, true);
    });
}

/** เข้าสู่โหมดแก้ไข: เติมฟอร์มจากระเบียนเดิม */
function startEdit(no) {
  const r = RECORDS.find(x => Number(x.no) === Number(no));
  if (!r) { toast('ไม่พบข้อมูลลำดับที่ ' + no, true); return; }
  EDIT_NO = Number(no);

  const setv = (id, v) => { const el = document.getElementById(id); if (el) el.value = (v === null || v === undefined) ? '' : v; };

  // ข้อมูลพื้นฐาน
  setv('name', r.name); setv('houseNo', r.houseNo); setv('moo', r.moo); setv('phone', r.phone);

  // จังหวัด → อำเภอ → ตำบล (ต้องเติมแบบ cascade)
  setv('province', r.province); onProvince();
  setv('amphoe', r.amphoe);     onAmphoe();
  setv('tambon', r.tambon);

  // อาชีพหลัก (รองรับ "อื่น ๆ")
  setOccField('main', r.mainOcc);
  setv('mainAreaRai', r.mainAreaRai); setv('mainAreaNgan', r.mainAreaNgan); setv('mainAreaWa', r.mainAreaWa);
  setv('mainPricePerKg', r.mainPricePerKg); setv('mainQtyKg', r.mainQtyKg);
  setv('mainIncome', r.mainIncome); setv('mainCost', r.mainCost); setv('targetIncome', r.targetIncome);

  // อาชีพเสริม
  setOccField('sub', r.subOcc);
  setv('subAreaRai', r.subAreaRai); setv('subAreaNgan', r.subAreaNgan); setv('subAreaWa', r.subAreaWa);
  setv('subPricePerKg', r.subPricePerKg); setv('subQtyKg', r.subQtyKg);
  setv('subIncome', r.subIncome); setv('subCost', r.subCost); setv('actualIncome', r.actualIncome);

  setv('note', r.note);

  // ปรับ UI เป็นโหมดแก้ไข
  document.getElementById('editBar').classList.remove('hidden');
  document.getElementById('editNoLabel').textContent = no;
  document.getElementById('saveBtn').textContent = '✔️ อัปเดตข้อมูล';
  switchTab('form');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  toast('เปิดแก้ไขลำดับที่ ' + no + ' — แก้ข้อมูลแล้วกด "อัปเดตข้อมูล"');
}

/** ตั้งค่า select อาชีพ รองรับค่าที่ไม่อยู่ในรายการ (→ อื่น ๆ + ช่องพิมพ์เอง) */
function setOccField(which, value) {
  const sel = document.getElementById(which + 'Occ');
  const v = value || '';
  const inList = Array.prototype.some.call(sel.options, o => o.value === v && v !== '');
  if (inList) {
    sel.value = v;
    document.getElementById(which + 'Other').value = '';
  } else if (v) {
    sel.value = 'อื่น ๆ';
    document.getElementById(which + 'Other').value = v;
  } else {
    sel.value = '';
    document.getElementById(which + 'Other').value = '';
  }
  toggleOther(which);
}

/** ยกเลิกการแก้ไข → กลับเป็นโหมดเพิ่มใหม่ */
function cancelEdit() {
  EDIT_NO = null;
  document.getElementById('editBar').classList.add('hidden');
  document.getElementById('saveBtn').textContent = '💾 บันทึกข้อมูล';
  clearForm();
}

function clearForm() {
  ['name','houseNo','moo','phone','mainOther','mainAreaRai','mainAreaNgan','mainAreaWa',
   'mainPricePerKg','mainQtyKg','mainIncome','mainCost','targetIncome','subOther',
   'subAreaRai','subAreaNgan','subAreaWa','subPricePerKg','subQtyKg','subIncome',
   'subCost','actualIncome','note']
    .forEach(id => document.getElementById(id).value = '');
  ['province','mainOcc','subOcc'].forEach(id => document.getElementById(id).value = '');
  onProvince(); // รีเซ็ต อำเภอ/ตำบล
  document.getElementById('mainAuto').textContent = '';
  document.getElementById('subAuto').textContent = '';
  toggleOther('main'); toggleOther('sub');
  document.getElementById('name').focus();
}

// ==================== สรุปข้อมูล + รายการ ====================
function loadData() {
  document.getElementById('byProvince').innerHTML = '<div class="empty">กำลังโหลด…</div>';
  document.getElementById('byOcc').innerHTML = '<div class="empty">กำลังโหลด…</div>';
  fetch(CONFIG.SCRIPT_URL + '?action=stats')
    .then(r => r.json())
    .then(renderStats)
    .catch(e => {
      document.getElementById('byProvince').innerHTML = '<div class="empty">โหลดไม่สำเร็จ: ' + e.message + '</div>';
      document.getElementById('byOcc').innerHTML = '';
    });

  const empty = document.getElementById('emptyMsg');
  empty.textContent = 'กำลังโหลด…'; empty.style.display = 'block';
  document.getElementById('tbody').innerHTML = '';
  fetch(CONFIG.SCRIPT_URL + '?action=list')
    .then(r => r.json())
    .then(recs => { RECORDS = recs || []; populateFilters(); renderTable(); })
    .catch(e => { empty.textContent = 'โหลดข้อมูลไม่สำเร็จ: ' + e.message; });
}

function renderStats(s) {
  document.getElementById('st-total').textContent  = (s.total || 0).toLocaleString();
  document.getElementById('st-prov').textContent   = Object.keys(s.byProvince || {}).length;
  document.getElementById('st-income').textContent = (s.sumMainIncome || 0).toLocaleString();
  document.getElementById('st-avg').textContent    = (s.avgMainIncome || 0).toLocaleString();
  renderBreakdown('byProvince', s.byProvince);
  renderBreakdown('byOcc', s.byMainOcc);
}

function renderBreakdown(elId, obj) {
  const el = document.getElementById(elId);
  el.innerHTML = '';
  const entries = Object.entries(obj || {}).sort((a, b) => b[1] - a[1]);
  if (!entries.length) { el.innerHTML = '<div class="empty">ยังไม่มีข้อมูล</div>'; return; }
  const max = Math.max.apply(null, entries.map(e => e[1]));
  entries.forEach(([key, count]) => {
    const pct = max ? Math.round(count / max * 100) : 0;
    const row = document.createElement('div'); row.className = 'brow';
    const label = document.createElement('span'); label.textContent = key;
    const bar = document.createElement('span'); bar.className = 'bar';
    const fill = document.createElement('i'); fill.style.width = pct + '%'; bar.appendChild(fill);
    const cnt = document.createElement('span'); cnt.className = 'c'; cnt.textContent = count.toLocaleString();
    row.appendChild(label); row.appendChild(bar); row.appendChild(cnt);
    el.appendChild(row);
  });
}

/** เติมตัวเลือกใน dropdown filter (จังหวัด / พืช-อาชีพหลัก) จากข้อมูลที่โหลดมา */
function populateFilters() {
  const provSel = document.getElementById('filterProvince');
  const occSel = document.getElementById('filterOcc');
  if (!provSel || !occSel) return;
  const keepProv = provSel.value, keepOcc = occSel.value;

  const provs = Array.from(new Set(RECORDS.map(r => r.province).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'th'));
  const occs  = Array.from(new Set(RECORDS.map(r => r.mainOcc).filter(Boolean)));
  const occsSorted = sortOcc(occs.indexOf('อื่น ๆ') === -1 ? occs.concat() : occs);

  provSel.innerHTML = '<option value="">ทุกจังหวัด</option>' +
    provs.map(p => '<option value="' + p + '">' + p + '</option>').join('');
  occSel.innerHTML = '<option value="">ทุกพืช/อาชีพหลัก</option>' +
    occsSorted.map(o => '<option value="' + o + '">' + o + '</option>').join('');

  // คงค่าที่เลือกไว้ถ้ายังมีอยู่
  if (Array.prototype.some.call(provSel.options, o => o.value === keepProv)) provSel.value = keepProv;
  if (Array.prototype.some.call(occSel.options, o => o.value === keepOcc)) occSel.value = keepOcc;
}

/** รายการหลังกรอง (ค้นหา + จังหวัด + พืช) เรียงตามลำดับ 1 → ล่าสุด */
function filteredRows() {
  const q = (document.getElementById('search').value || '').toLowerCase();
  const fp = document.getElementById('filterProvince') ? document.getElementById('filterProvince').value : '';
  const fo = document.getElementById('filterOcc') ? document.getElementById('filterOcc').value : '';
  return RECORDS.filter(r => {
    if (fp && r.province !== fp) return false;
    if (fo && r.mainOcc !== fo) return false;
    if (q && ![r.name, r.tambon, r.amphoe, r.province, r.mainOcc, r.subOcc].join(' ').toLowerCase().includes(q)) return false;
    return true;
  }).sort((a, b) => (Number(a.no) || 0) - (Number(b.no) || 0));
}

/** เมื่อค้นหา/เปลี่ยน filter → กลับไปหน้า 1 แล้ว render */
function onFilterChange() { PAGE = 1; renderTable(); }

/** ตารางรายการ — ลำดับคอลัมน์ตรงกับหัวตารางและชีต + แบ่งหน้า 10 รายการ/หน้า + ปุ่มแก้ไข */
function renderTable() {
  const all = filteredRows();
  const totalPages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  if (PAGE > totalPages) PAGE = totalPages;
  if (PAGE < 1) PAGE = 1;
  const start = (PAGE - 1) * PAGE_SIZE;
  const rows = all.slice(start, start + PAGE_SIZE);

  const tb = document.getElementById('tbody'); tb.innerHTML = '';
  const nf = v => (v === '' || v === null || v === undefined) ? '' : (isNaN(v) ? v : Number(v).toLocaleString());

  rows.forEach(r => {
    const tr = document.createElement('tr');
    // คอลัมน์ "จัดการ" (ปุ่มแก้ไข) — ตรึงด้านซ้าย
    const tdEdit = document.createElement('td'); tdEdit.className = 'col-manage';
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn-edit'; btn.textContent = '✏️ แก้ไข';
    btn.onclick = () => startEdit(r.no);
    tdEdit.appendChild(btn); tr.appendChild(tdEdit);

    [r.no, r.name, r.houseNo, r.moo, r.province, r.amphoe, r.tambon, r.phone,
     r.mainOcc, nf(r.mainAreaRai), nf(r.mainAreaNgan), nf(r.mainAreaWa),
     nf(r.mainPricePerKg), nf(r.mainQtyKg), nf(r.mainIncome), nf(r.mainCost), nf(r.targetIncome),
     r.subOcc, nf(r.subAreaRai), nf(r.subAreaNgan), nf(r.subAreaWa),
     nf(r.subPricePerKg), nf(r.subQtyKg), nf(r.subIncome), nf(r.subCost), nf(r.actualIncome),
     r.note]
      .forEach(v => { const td = document.createElement('td'); td.textContent = (v === null || v === undefined) ? '' : v; tr.appendChild(td); });
    tb.appendChild(tr);
  });

  const empty = document.getElementById('emptyMsg');
  if (all.length === 0) { empty.style.display = 'block'; empty.textContent = RECORDS.length ? 'ไม่พบข้อมูลตามเงื่อนไข' : 'ยังไม่มีข้อมูล'; }
  else empty.style.display = 'none';

  renderPager(all.length, totalPages, start, rows.length);
}

/** แถบแบ่งหน้า */
function renderPager(total, totalPages, start, shown) {
  const pg = document.getElementById('pager');
  if (!pg) return;
  pg.innerHTML = '';
  if (total === 0) return;

  const info = document.createElement('span');
  info.className = 'pager-info';
  info.textContent = 'แสดง ' + (start + 1) + '–' + (start + shown) + ' จาก ' + total + ' รายการ';
  pg.appendChild(info);

  const mkBtn = (label, page, disabled, active) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pbtn' + (active ? ' active' : '');
    b.textContent = label; b.disabled = !!disabled;
    if (!disabled && !active) b.onclick = () => goPage(page);
    return b;
  };

  const nav = document.createElement('div'); nav.className = 'pager-nav';
  nav.appendChild(mkBtn('‹ ก่อนหน้า', PAGE - 1, PAGE <= 1, false));

  // เลขหน้า (ย่อด้วย … เมื่อมีหลายหน้า)
  const pages = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - PAGE) <= 1) pages.push(p);
    else if (pages[pages.length - 1] !== '…') pages.push('…');
  }
  pages.forEach(p => {
    if (p === '…') { const s = document.createElement('span'); s.className = 'pdots'; s.textContent = '…'; nav.appendChild(s); }
    else nav.appendChild(mkBtn(String(p), p, false, p === PAGE));
  });

  nav.appendChild(mkBtn('ถัดไป ›', PAGE + 1, PAGE >= totalPages, false));
  pg.appendChild(nav);
}

function goPage(p) { PAGE = p; renderTable(); window.scrollTo({ top: document.getElementById('tbl').offsetTop - 80, behavior: 'smooth' }); }

// ==================== ดาวน์โหลด Excel / CSV ====================
// หัวตาราง + ลำดับฟิลด์ (ตรงกับ Code.gs / ชีต ยกเว้นวันที่บันทึก)
const EXPORT_COLS = [
  ['ลำดับที่', 'no'], ['ชื่อ - สกุล', 'name'], ['บ้านเลขที่', 'houseNo'], ['หมู่ที่', 'moo'],
  ['จังหวัด', 'province'], ['อำเภอ', 'amphoe'], ['ตำบล', 'tambon'], ['เบอร์โทร', 'phone'],
  ['อาชีพหลัก', 'mainOcc'], ['พื้นที่ปลูก-หลัก (ไร่)', 'mainAreaRai'], ['พื้นที่ปลูก-หลัก (งาน)', 'mainAreaNgan'], ['พื้นที่ปลูก-หลัก (ตร.วา)', 'mainAreaWa'],
  ['ราคาขายต่อกิโล-หลัก', 'mainPricePerKg'], ['ปริมาณที่ขาย-หลัก (กก.)', 'mainQtyKg'], ['รายได้อาชีพหลัก', 'mainIncome'], ['ต้นทุนอาชีพหลัก', 'mainCost'], ['รายได้เป้าหมายหลัก', 'targetIncome'],
  ['อาชีพเสริม', 'subOcc'], ['พื้นที่ปลูก-เสริม (ไร่)', 'subAreaRai'], ['พื้นที่ปลูก-เสริม (งาน)', 'subAreaNgan'], ['พื้นที่ปลูก-เสริม (ตร.วา)', 'subAreaWa'],
  ['ราคาขายต่อกิโล-เสริม', 'subPricePerKg'], ['ปริมาณที่ขาย-เสริม (กก.)', 'subQtyKg'], ['รายได้อาชีพเสริม', 'subIncome'], ['ต้นทุนอาชีพเสริม', 'subCost'], ['รายได้จริง', 'actualIncome'],
  ['หมายเหตุ', 'note']
];

/** คืนรายการตามที่กรองปัจจุบัน (ค้นหา + จังหวัด + พืช) สำหรับดาวน์โหลด */
function exportRows() {
  return filteredRows();
}

function fileStamp() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes());
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
}

function downloadCSV() {
  const rows = exportRows();
  if (!rows.length) { toast('ไม่มีข้อมูลให้ดาวน์โหลด', true); return; }
  const esc = v => {
    v = (v === null || v === undefined) ? '' : String(v);
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  };
  const header = EXPORT_COLS.map(c => esc(c[0])).join(',');
  const body = rows.map(r => EXPORT_COLS.map(c => esc(r[c[1]])).join(',')).join('\n');
  const csv = '\uFEFF' + header + '\n' + body;   // BOM ให้ Excel อ่านภาษาไทยถูก
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'ข้อมูลครัวเรือน_' + fileStamp() + '.csv');
  toast('ดาวน์โหลด CSV แล้ว (' + rows.length + ' รายการ)');
}

/** Excel แบบ .xls (ตาราง HTML) — เปิดใน Excel ได้ ภาษาไทยถูกต้อง ไม่ต้องใช้ไลบรารี */
function downloadExcel() {
  const rows = exportRows();
  if (!rows.length) { toast('ไม่มีข้อมูลให้ดาวน์โหลด', true); return; }
  const esc = v => String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const th = EXPORT_COLS.map(c => '<th style="background:#1f6f54;color:#fff;border:1px solid #ccc;padding:4px">' + esc(c[0]) + '</th>').join('');
  const trs = rows.map(r => '<tr>' + EXPORT_COLS.map(c =>
    '<td style="border:1px solid #ccc;padding:4px;mso-number-format:\'\\@\'">' + esc(r[c[1]]) + '</td>').join('') + '</tr>').join('');
  const html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">' +
    '<head><meta charset="utf-8"></head><body><table border="1">' +
    '<thead><tr>' + th + '</tr></thead><tbody>' + trs + '</tbody></table></body></html>';
  triggerDownload(new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' }), 'ข้อมูลครัวเรือน_' + fileStamp() + '.xls');
  toast('ดาวน์โหลด Excel แล้ว (' + rows.length + ' รายการ)');
}

// ==================== แจ้งเตือน ====================
let toastTimer;
function toast(msg, isErr) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = 'toast show' + (isErr ? ' error' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.className = 'toast' + (isErr ? ' error' : ''), 2800);
}