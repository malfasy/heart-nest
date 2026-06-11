function afterRender(){
  const updateProgress = () => {
      const all=document.querySelectorAll('.task-checkbox');
      if(all.length === 0) return;
      const checked=document.querySelectorAll('.task-checkbox:checked');
      const pct=Math.round((checked.length/all.length)*100);
      document.querySelectorAll('.task-progress-text').forEach(e=>e.textContent=pct+'%');
      document.querySelectorAll('.task-progress-bar').forEach(e=>e.style.width=pct+'%');
  };

  // Initialize progress on page load
  updateProgress();

  document.querySelectorAll('.task-checkbox').forEach(cb=>{
    cb.addEventListener('change',(e)=>{
      const taskId = e.target.dataset.taskId;
      if(taskId) {
          localStorage.setItem(taskId, e.target.checked);
      }
      updateProgress();
    });
  });

  const monForm=document.getElementById('monitoring-form');
  if(monForm){
    monForm.addEventListener('submit',async e=>{
      e.preventDefault();
      const fd=new FormData(monForm);
      const data={
        user_id:D.user.id,
        profile_id:D.profileId,
        record_date:today(),
        spo2:fd.get('spo2')?parseInt(fd.get('spo2')):null,
        heart_rate:fd.get('heart_rate')?parseInt(fd.get('heart_rate')):null,
        pain_level:fd.get('pain_level')?parseInt(fd.get('pain_level')):null,
        temp:fd.get('temp')?parseFloat(fd.get('temp')):null,
        blood_volume:fd.get('blood_volume')||null,
        blood_color:fd.get('blood_color')||null,
        blood_clots:fd.get('blood_clots')||null,
        stump_pain:fd.get('stump_pain')?parseInt(fd.get('stump_pain')):null,
        phantom_pain:fd.get('phantom_pain')?parseInt(fd.get('phantom_pain')):null,
        wound_color:fd.get('wound_color')||null,
        wound_swelling:fd.get('wound_swelling')||null,
        wound_fluid:fd.get('wound_fluid')||null,
        wound_odor:fd.get('wound_odor')||null,
      };
      const{error}=await _supabase.from('user_daily_monitoring').upsert(data,{onConflict:'user_id,profile_id,record_date'});
      if(error){alert('Error: '+error.message);return;}
      window.location.href='?page=home';
    });
  }

  const woundForm=document.getElementById('wound-form');
  const woundPhoto=document.getElementById('wound-photo');
  if(woundPhoto){
    woundPhoto.addEventListener('change',e=>{
      const file=e.target.files[0];if(!file)return;
      const reader=new FileReader();
      reader.onload=ev=>{
        document.getElementById('wound-img').src=ev.target.result;
        document.getElementById('wound-preview').classList.remove('hidden');
      };
      reader.readAsDataURL(file);
    });
  }
  if(woundForm){
    woundForm.addEventListener('submit',async e=>{
      e.preventDefault();
      const fd=new FormData(woundForm);
      const file=woundPhoto?.files[0];
      let imageUrl=null;

      if(file){
        const ext=file.name.split('.').pop();
        const path=`${D.user.id}/${today()}_${Date.now()}.${ext}`;
        const{data:upData,error:upErr}=await _supabase.storage.from('wound-photos').upload(path,file);
        if(upErr){alert('Upload error: '+upErr.message);return;}
        const{data:urlData}=_supabase.storage.from('wound-photos').getPublicUrl(path);
        imageUrl=urlData?.publicUrl||null;
      }

      const data={
        user_id:D.user.id,
        profile_id:D.profileId,
        record_date:today(),
        image_url:imageUrl,
        status:fd.get('status')||'Normal',
        note:fd.get('note')||'',
      };
      const{error}=await _supabase.from('user_wound_logs').upsert(data,{onConflict:'user_id,profile_id,record_date'});
      if(error){alert('Error: '+error.message);return;}
      window.location.href='?page=woundlog';
    });
  }

  if (D.page === 'monitoring' && D.monHistory && D.monHistory.length > 0 && window.Chart) {
      const hist = [...D.monHistory].reverse();
      const labels = hist.map(m => {
          const d = new Date(m.created_at || m.updated_at || new Date());
          return d.toLocaleDateString('id-ID', {day:'numeric', month:'short'}) + ' ' + d.toLocaleTimeString('id-ID', {hour:'2-digit', minute:'2-digit'});
      });

      const buildChart = (id, label, data, color, yMin, yMax) => {
          const ctx = document.getElementById(id);
          if (!ctx) return;
          new Chart(ctx, {
              type: 'bar',
              data: {
                  labels: labels,
                  datasets: [{
                      label: label,
                      data: data,
                      backgroundColor: color,
                      borderRadius: 4
                  }]
              },
              options: {
                  responsive: true,
                  maintainAspectRatio: false,
                  scales: {
                      y: { suggestedMin: yMin, suggestedMax: yMax },
                      x: { ticks: { maxRotation: 45, minRotation: 45, font: { size: 9 } } }
                  },
                  plugins: { legend: { display: false } }
              }
          });
      };

      buildChart('chart-spo2', 'SpO2 (%)', hist.map(m => m.spo2), '#728BA9', 80, 100);
      buildChart('chart-hr', 'Detak Jantung (bpm)', hist.map(m => m.heart_rate), '#5A6C7A', 40, 150);
      buildChart('chart-temp', 'Suhu Tubuh (°C)', hist.map(m => m.temp), '#D46A6A', 35, 41);
      buildChart('chart-pain', 'Nyeri (0-10)', hist.map(m => m.pain_level ?? m.stump_pain ?? null), '#728BA9', 0, 10);
  }

  if (D.page === 'home') {
      renderMedWidget();
  }
}

// ==========================================
// Medication Management
// ==========================================
window.openMedModal = function() {
    const m = document.getElementById('med-modal');
    m.classList.remove('hidden');
    setTimeout(() => {
        m.classList.remove('opacity-0');
        document.getElementById('med-modal-content').classList.remove('scale-95');
    }, 10);
    renderMeds();
};

window.closeMedModal = function() {
    const m = document.getElementById('med-modal');
    m.classList.add('opacity-0');
    document.getElementById('med-modal-content').classList.add('scale-95');
    setTimeout(() => m.classList.add('hidden'), 300);
};

window.getMeds = function() {
    const defaultMeds = [
        { id: 'm1', name: 'Aspirin (Pengencer Darah)', time: 'Pagi' },
        { id: 'm2', name: 'Statin (Penurun Kolesterol)', time: 'Pagi' },
        { id: 'm3', name: 'Vitamin / Suplemen', time: 'Siang' },
        { id: 'm4', name: 'Obat Pereda Nyeri', time: 'Malam' }
    ];
    if(!D.user) return defaultMeds;
    const stored = localStorage.getItem('userMeds_' + D.user.id);
    return stored ? JSON.parse(stored) : defaultMeds;
};

window.saveMeds = function(meds) {
    if(D.user) localStorage.setItem('userMeds_' + D.user.id, JSON.stringify(meds));
    renderMeds();
    if(D.page === 'home') renderMedWidget();
};

window.renderMeds = function() {
    const list = document.getElementById('med-modal-list');
    if(!list) return;
    const meds = getMeds();
    if(meds.length === 0) {
        list.innerHTML = '<p class="text-sm text-[#A3ACA0] text-center py-4 font-medium">Belum ada obat. Tambahkan di bawah.</p>';
        return;
    }
    list.innerHTML = meds.map(m => `
        <div class="flex items-center justify-between p-4 bg-[#F8FCFF] rounded-xl border border-[#DAE3EC]">
            <div>
                <p class="font-bold text-sm text-[#5A6C7A]">${m.name}</p>
                <p class="text-xs font-bold text-[#728BA9] mt-1">${m.time}</p>
            </div>
            <button onclick="deleteMed('${m.id}')" class="text-[#D46A6A] font-bold text-xs hover:underline bg-[#FEE2E2] px-3 py-1.5 rounded-lg">Hapus</button>
        </div>
    `).join('');
};

window.addMed = function() {
    const nameInput = document.getElementById('new-med-name');
    const name = nameInput.value.trim();
    if(!name) return alert('Nama obat tidak boleh kosong');
    
    const times = [];
    if(document.getElementById('new-med-pagi').checked) times.push('Pagi');
    if(document.getElementById('new-med-siang').checked) times.push('Siang');
    if(document.getElementById('new-med-malam').checked) times.push('Malam');
    if(times.length === 0) return alert('Pilih setidaknya satu waktu minum obat (Pagi/Siang/Malam)');
    
    const meds = getMeds();
    times.forEach(t => {
        meds.push({ id: 'm_' + Date.now() + Math.random().toString(36).substr(2,5), name: name, time: t });
    });
    saveMeds(meds);
    
    nameInput.value = '';
    document.getElementById('new-med-pagi').checked = false;
    document.getElementById('new-med-siang').checked = false;
    document.getElementById('new-med-malam').checked = false;
};

window.deleteMed = function(id) {
    let meds = getMeds();
    meds = meds.filter(m => m.id !== id);
    saveMeds(meds);
};

window.renderMedWidget = function() {
    const w = document.getElementById('med-widget-list');
    if(!w) return;
    const meds = getMeds();
    if(meds.length === 0) {
        w.innerHTML = '<p class="text-sm text-[#A3ACA0] font-medium text-center py-6 border-2 border-dashed border-[#DAE3EC] rounded-xl">Belum ada jadwal obat.<br>Klik tombol <strong>⚙️ Atur Obat</strong> di atas.</p>';
        return;
    }
    const today = new Date().toISOString().split('T')[0];
    w.innerHTML = meds.map(m => {
        const key = 'medCheck_' + D.user.id + '_' + today + '_' + m.id;
        const checked = localStorage.getItem(key) === 'true';
        return `
        <label class="flex items-center gap-3 p-3.5 bg-[#F8FCFF] rounded-xl border border-[#DAE3EC] cursor-pointer hover:bg-[#ECF2E6] transition-colors group">
            <input type="checkbox" onchange="toggleMed('${key}', this.checked)" class="w-5 h-5 rounded border-[#DAE3EC] text-[#728BA9] focus:ring-0 accent-[#728BA9]" ${checked ? 'checked' : ''}>
            <div class="flex-1">
                <p class="text-sm font-bold ${checked ? 'text-[#A3ACA0] line-through' : 'text-[#5A6C7A] group-hover:text-[#728BA9]'} transition-all">${m.name}</p>
            </div>
            <span class="text-xs font-bold px-2 py-1 rounded-md" style="background:${checked ? '#ECF2E6' : '#DAE3EC'}; color:${checked ? '#A3ACA0' : '#5A6C7A'};">${m.time}</span>
        </label>
        `;
    }).join('');
};

window.toggleMed = function(key, isChecked) {
    localStorage.setItem(key, isChecked);
    renderMedWidget();
};
