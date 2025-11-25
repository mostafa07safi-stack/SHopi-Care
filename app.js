// مفاتيح التخزين
const LS_LISTINGS = 'car_listings_v1';
const LS_SELLER = 'current_seller_v1';

// عناصر DOM
const listingsEl = document.getElementById('listings');
const myListingsEl = document.getElementById('myListings');
const sellerInfoEl = document.getElementById('sellerInfo');

const btnOpenSeller = document.getElementById('btnOpenSeller');
const sellerModal = document.getElementById('sellerModal');
const sellerForm = document.getElementById('sellerForm');
const sellerNameInput = document.getElementById('sellerName');
const sellerEmailInput = document.getElementById('sellerEmail');
const btnCloseSeller = document.getElementById('btnCloseSeller');

const addModal = document.getElementById('addModal');
const btnOpenAdd = document.getElementById('btnOpenAdd');
const addForm = document.getElementById('addForm');
const addTitle = document.getElementById('addTitle');
const btnCancelAdd = document.getElementById('btnCancelAdd');

const adImagesInput = document.getElementById('adImages');
const adImgUrlInput = document.getElementById('adImgUrl');
const previewImages = document.getElementById('previewImages');

const detailsModal = document.getElementById('detailsModal');
const detailsContent = document.getElementById('detailsContent');
const closeDetails = document.getElementById('closeDetails');

const searchInput = document.getElementById('search');
const filterBrand = document.getElementById('filterBrand');

// حالة التطبيق
let listings = JSON.parse(localStorage.getItem(LS_LISTINGS) || '[]');
let currentSeller = JSON.parse(localStorage.getItem(LS_SELLER) || 'null');
let editingId = null;
let tempFiles = []; // مصفوفة للمعاينات (data URLs)

// --- Utilities ---
function saveListings(){ localStorage.setItem(LS_LISTINGS, JSON.stringify(listings)); }
function saveSeller(){ localStorage.setItem(LS_SELLER, JSON.stringify(currentSeller)); }
function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }

// --- Seller UI ---
function openSellerModal(){ sellerModal.classList.remove('hidden'); 
  if(currentSeller){ sellerNameInput.value = currentSeller.name || ''; sellerEmailInput.value = currentSeller.email || ''; }
}
function closeSellerModal(){ sellerModal.classList.add('hidden'); }

btnOpenSeller.onclick = openSellerModal;
btnCloseSeller.onclick = closeSellerModal;

sellerForm.onsubmit = (e) => {
  e.preventDefault();
  const name = sellerNameInput.value.trim();
  if(!name) return alert('أدخل اسم البائع');
  currentSeller = { id: currentSeller?.id || uid(), name, email: sellerEmailInput.value.trim() };
  saveSeller();
  renderSellerPanel();
  closeSellerModal();
};

// عرض معلومات البائع وازرار تسجيل الخروج
function renderSellerPanel(){
  if(!currentSeller){
    sellerInfoEl.innerHTML = `<div>لم تقم بتسجيل الدخول كبائع بعد.</div><button id="btnStartAsSeller" class="btn btn-primary">التسجيل كبائع</button>`;
    document.getElementById('btnStartAsSeller').onclick = openSellerModal;
    myListingsEl.innerHTML = '<div class="muted">تسجيل الدخول يعرض لك إعلاناتك هنا.</div>';
    return;
  }
  sellerInfoEl.innerHTML = `
    <div><strong>${escapeHtml(currentSeller.name)}</strong></div>
    <div class="muted">${escapeHtml(currentSeller.email||'')}</div>
    <div style="margin-top:8px">
      <button id="btnLogout" class="btn btn-outline">تسجيل الخروج</button>
    </div>
  `;
  document.getElementById('btnLogout').onclick = () => {
    if(!confirm('تسجيل الخروج سيخفي إعلاناتك من لوحة الإدارة المحلية. هل تريد المتابعة؟')) return;
    currentSeller = null; saveSeller(); renderSellerPanel(); renderListings(); renderMyListings();
  };
}

// --- Add / Edit modal ---
btnOpenAdd.onclick = () => {
  if(!currentSeller) return alert('يجب تسجيل حساب بائع أولاً (زر "حساب البائع")');
  openAddModal();
};
function openAddModal(listing = null){
  tempFiles = [];
  previewImages.innerHTML = '';
  addModal.classList.remove('hidden');
  if(listing){
    addTitle.textContent = 'تعديل الإعلان';
    editingId = listing.id;
    // ملأ الحقول
    document.getElementById('adTitle').value = listing.title || '';
    document.getElementById('adBrand').value = listing.brand || '';
    document.getElementById('adModel').value = listing.model || '';
    document.getElementById('adYear').value = listing.year || '';
    document.getElementById('adPrice').value = listing.price || '';
    document.getElementById('adDescription').value = listing.description || '';
    document.getElementById('adImgUrl').value = listing.imgUrl || '';
    // عرض الصور الحالية
    if(Array.isArray(listing.images)) listing.images.forEach(src => addPreviewFromSrc(src));
  } else {
    addTitle.textContent = 'إضافة إعلان جديد';
    editingId = null;
    addForm.reset();
  }
}
btnCancelAdd.onclick = ()=> { addModal.classList.add('hidden'); editingId=null; previewImages.innerHTML=''; tempFiles=[]; };

// حذف صورة معاينة
function createThumb(src, removable=true, onRemove=null){
  const wrap = document.createElement('div'); wrap.className='img-thumb';
  const img = document.createElement('img'); img.src = src;
  const btn = document.createElement('button'); btn.className='thumb-remove'; btn.textContent='حذف';
  wrap.appendChild(img);
  if(removable){
    wrap.appendChild(btn);
    btn.onclick = () => { wrap.remove(); if(onRemove) onRemove(src); };
  }
  return wrap;
}
function addPreviewFromSrc(src){ previewImages.appendChild(createThumb(src, true, srcToRemove => {
  // remove from tempFiles or existing listing images (handled on save)
})); }

// قراءة ملفات الصور المحملة للمعاينة وتخزين data URLs
adImagesInput.onchange = (e) => {
  const files = Array.from(e.target.files || []);
  files.forEach(file => {
    if(!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      tempFiles.push(ev.target.result); // data URL
      addPreviewFromSrc(ev.target.result);
    };
    reader.readAsDataURL(file);
  });
  // نعيد قيمة الحقل حتى يمكن رفع نفس الملف لاحقاً
  adImagesInput.value = '';
};

// حفظ الإعلان (إضافة أو تعديل)
addForm.onsubmit = (e) => {
  e.preventDefault();
  if(!currentSeller) return alert('يجب أن تكون مسجلاً كبائع لإضافة إعلان.');

  const newData = {
    title: document.getElementById('adTitle').value.trim(),
    brand: document.getElementById('adBrand').value.trim(),
    model: document.getElementById('adModel').value.trim(),
    year: document.getElementById('adYear').value.trim(),
    price: Number(document.getElementById('adPrice').value) || 0,
    description: document.getElementById('adDescription').value.trim(),
    imgUrl: document.getElementById('adImgUrl').value.trim(),
  };

  // إذا كان تعديلًا، نحافظ على الصور القديمة ونضيف الجديدة
  if(editingId){
    const idx = listings.findIndex(l => l.id === editingId);
    if(idx === -1) return alert('الإعلان غير موجود');
    // تأكد أن البائع يملك الإعلان
    if(listings[idx].sellerId !== currentSeller.id) return alert('لا تملك صلاحية تعديل هذا الإعلان');

    // دمج الصور: صور قديمة + tempFiles
    listings[idx] = {
      ...listings[idx],
      ...newData,
      images: [...(listings[idx].images || []), ...tempFiles]
    };
  } else {
    // إنشاء إعلان جديد
    const newListing = {
      id: uid(),
      sellerId: currentSeller.id,
      sellerName: currentSeller.name,
      createdAt: new Date().toISOString(),
      images: [...tempFiles], // data URLs
      ...newData
    };
    // إذا لم توجد صورة وًيوجد رابط، استخدم الرابط كصورة أولى
    if(newListing.images.length === 0 && newListing.imgUrl) newListing.images.push(newListing.imgUrl);
    listings.unshift(newListing);
  }

  saveListings();
  addModal.classList.add('hidden');
  editingId = null;
  tempFiles = [];
  previewImages.innerHTML = '';
  renderListings();
  renderMyListings();
  fillFilterBrands();
};

// --- Render listings ---
function renderListings(){
  const q = searchInput.value.trim().toLowerCase();
  const brand = filterBrand.value;
  const filtered = listings.filter(l => {
    if(q){
      const text = (l.title + ' ' + l.brand + ' ' + l.model + ' ' + l.description).toLowerCase();
      if(!text.includes(q)) return false;
    }
    if(brand && l.brand !== brand) return false;
    return true;
  });
  listingsEl.innerHTML = filtered.map(l => {
    const img = (l.images && l.images[0]) ? l.images[0] : (l.imgUrl || '');
    return `
      <div class="card" data-id="${l.id}">
        <img src="${escapeHtml(img)}" onerror="this.src='placeholder.png'">
        <div class="card-body">
          <div class="card-title">${escapeHtml(l.title)}</div>
          <div class="card-meta">${escapeHtml(l.brand)} • ${escapeHtml(l.model)} • ${escapeHtml(l.year||'')}</div>
          <div class="card-meta">البائع: ${escapeHtml(l.sellerName||'')}</div>
          <div class="card-actions">
            <button class="btn btn-outline" data-action="view" data-id="${l.id}">تفاصيل</button>
            ${currentSeller && l.sellerId === currentSeller.id ? `<button class="btn" data-action="edit" data-id="${l.id}">تعديل</button>
            <button class="btn btn-outline" data-action="delete" data-id="${l.id}">حذف</button>` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');

  // ربط الأزرار
  document.querySelectorAll('[data-action="view"]').forEach(btn => btn.onclick = () => openDetails(btn.dataset.id));
  document.querySelectorAll('[data-action="edit"]').forEach(btn => btn.onclick = () => {
    const id = btn.dataset.id; const listing = listings.find(x=>x.id===id);
    if(!listing) return;
    if(listing.sellerId !== currentSeller?.id) return alert('لا تملك صلاحية التعديل');
    openAddModal(listing);
  });
  document.querySelectorAll('[data-action="delete"]').forEach(btn => btn.onclick = () => {
    const id = btn.dataset.id;
    if(!confirm('هل تريد حذف هذا الإعلان؟')) return;
    const idx = listings.findIndex(x=>x.id===id);
    if(idx===-1) return;
    if(listings[idx].sellerId !== currentSeller?.id) return alert('لا تملك صلاحية الحذف');
    listings.splice(idx,1);
    saveListings(); renderListings(); renderMyListings(); fillFilterBrands();
  });
}

// --- My listings for current seller ---
function renderMyListings(){
  if(!currentSeller){ myListingsEl.innerHTML = '<div class="muted">سجل كبائع لمشاهدة إعلاناتك هنا.</div>'; return; }
  const mine = listings.filter(l => l.sellerId === currentSeller.id);
  if(mine.length === 0) { myListingsEl.innerHTML = '<div class="muted">ليس لديك إعلانات بعد.</div>'; return; }
  myListingsEl.innerHTML = mine.map(l => `
    <div class="manager-item">
      <div>
        <div><strong>${escapeHtml(l.title)}</strong></div>
        <div class="muted">${escapeHtml(l.brand)} • ${escapeHtml(l.model)}</div>
      </div>
      <div style="display:flex;gap:6px">
        <button class="btn" data-action="edit" data-id="${l.id}">تعديل</button>
        <button class="btn btn-outline" data-action="delete" data-id="${l.id}">حذف</button>
      </div>
    </div>
  `).join('');
  myListingsEl.querySelectorAll('[data-action="edit"]').forEach(b => b.onclick = () => {
    const id = b.dataset.id; const listing = listings.find(x=>x.id===id); openAddModal(listing);
  });
  myListingsEl.querySelectorAll('[data-action="delete"]').forEach(b => b.onclick = () => {
    if(!confirm('حذف الإعلان؟')) return;
    const id = b.dataset.id; listings = listings.filter(x=>x.id!==id); saveListings(); renderListings(); renderMyListings(); fillFilterBrands();
  });
}

// --- Details modal (عرض صور وحذف صورة منفردة إذا كان البائع المالك) ---
function openDetails(id){
  const l = listings.find(x=>x.id===id); if(!l) return;
  let html = `<div class="details-grid">`;
  const left = `<div>
    ${(l.images && l.images.length) ? l.images.map((src,idx) => `<div style="margin-bottom:8px;position:relative">
      <img src="${escapeHtml(src)}" style="width:100%;height:150px;object-fit:cover;border-radius:6px">
      ${(currentSeller && currentSeller.id===l.sellerId) ? `<button data-src="${idx}" class="btn btn-outline" style="position:absolute;left:8px;top:8px" data-action="del-img">حذف صورة</button>` : '' }
    </div>`).join('') : `<img src="${escapeHtml(l.imgUrl||'placeholder.png')}" class="details-img">`}
    </div>`;

  const right = `<div>
    <h3>${escapeHtml(l.title)}</h3>
    <div class="muted">${escapeHtml(l.brand)} • ${escapeHtml(l.model)} • ${escapeHtml(l.year||'')}</div>
    <p style="margin-top:12px">${escapeHtml(l.description||'')}</p>
    <p style="font-weight:700;margin-top:8px">السعر: ${escapeHtml(String(l.price||'---'))}</p>
    <p class="muted">البائع: ${escapeHtml(l.sellerName||'غير معروف')}</p>
  </div>`;

  html += left + right + `</div><div style="margin-top:12px"><button id="closeDetailsBtn" class="btn btn-outline">إغلاق</button></div>`;
  detailsContent.innerHTML = html;
  detailsModal.classList.remove('hidden');

  // bind delete image buttons
  detailsContent.querySelectorAll('[data-action="del-img"]').forEach(btn => {
    btn.onclick = () => {
      if(!currentSeller || currentSeller.id !== l.sellerId) return alert('غير مسموح');
      const idx = Number(btn.dataset.src);
      if(!confirm('حذف هذه الصورة؟')) return;
      l.images.splice(idx,1);
      saveListings(); openDetails(id); // إعادة فتح لتحديث المعرض
    };
  });
  document.getElementById('closeDetailsBtn').onclick = ()=> detailsModal.classList.add('hidden');
}
closeDetails.onclick = ()=> detailsModal.classList.add('hidden');

// --- Filter brands ---
function fillFilterBrands(){
  const brands = Array.from(new Set(listings.map(l => l.brand).filter(Boolean)));
  filterBrand.innerHTML = `<option value="">كل الماركات</option>` + brands.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
}

// --- Helpers ---
function escapeHtml(s){ if(s===null||s===undefined) return ''; return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]); }
function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }

// --- Bind filter events ---
searchInput.oninput = renderListings;
filterBrand.onchange = renderListings;

// --- init demo data if empty (اختياري) ---
if(listings.length === 0){
  listings = [
    { id: uid(), sellerId: 'demo1', sellerName:'محمد', title:'تويوتا كورولا 2019', brand:'تويوتا', model:'كورولا', year:'2019', price:75000, description:'حالة ممتازة', images: ['https://picsum.photos/seed/car1/600/400'] },
    { id: uid(), sellerId: 'demo2', sellerName:'أحمد', title:'هونداي إلنترا 2020', brand:'هيونداي', model:'إلنترا', year:'2020', price:95000, description:'قليلة الاستعمال', images: ['https://picsum.photos/seed/car2/600/400'] },
  ];
  saveListings();
}

// --- startup render ---
renderSellerPanel();
renderListings();
renderMyListings();
fillFilterBrands();
