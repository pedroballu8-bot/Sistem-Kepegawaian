(function(){
  var cfg = window.APP_CONFIG || {};
  var configured = !!(window.supabase && cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
    cfg.SUPABASE_URL.indexOf("GANTI") < 0 && cfg.SUPABASE_ANON_KEY.indexOf("GANTI") < 0);
  var db = configured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
  var NOT_CONFIGURED = "Supabase belum dikonfigurasi. Isi URL dan key di config.js.";

  var rows = [], editId = null, sort = { key: "nama", dir: 1 };
  var $ = function(id){ return document.getElementById(id); };
  var rupiah = function(n){ return "Rp" + Math.round(Number(n) || 0).toLocaleString("id-ID"); };
  function rupiahRingkas(n){
    n = Math.round(Number(n) || 0);
    if (n >= 1e9) return "Rp" + (n / 1e9).toLocaleString("id-ID", { maximumFractionDigits: 2 }) + " miliar";
    if (n >= 1e6) return "Rp" + (n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " jt";
    return rupiah(n);
  }
  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
    });
  }
  function fmtTgl(d){
    return d ? new Date(d + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "-";
  }
  function todayStr(){
    var x = new Date();
    return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
  }
  var toastTimer;
  function toast(msg){
    var t = $("toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(function(){ t.classList.remove("show"); }, 2400);
  }

  // ===== Data =====
  function load(){
    return db.from("pegawai").select("*").order("nama").then(function(res){
      if (res.error) { toast("Gagal memuat data: " + res.error.message); rows = []; }
      else rows = res.data || [];
      render();
      loadToday();
      loadAkun();
    });
  }

  function countBy(list, key, fallback){
    var m = {};
    list.forEach(function(r){ var k = r[key] || fallback; m[k] = (m[k] || 0) + 1; });
    return Object.keys(m).map(function(k){ return [k, m[k]]; }).sort(function(a, b){ return b[1] - a[1]; });
  }
  function bars(pairs){
    if (!pairs.length) return '<p class="muted">Belum ada data.</p>';
    var max = Math.max.apply(null, pairs.map(function(p){ return p[1]; }));
    return pairs.map(function(p){
      return '<div class="hrow"><span>' + esc(p[0]) + '</span><div class="hbar"><i style="width:' + (p[1] / max * 100) + '%"></i></div><b>' + p[1] + '</b></div>';
    }).join("");
  }

  // ===== Tampilan =====
  function render(){
    var aktif = rows.filter(function(r){ return r.aktif; });
    $("sTotal").textContent = rows.length;
    $("sAktif").textContent = aktif.length;
    $("sDept").textContent = new Set(rows.map(function(r){ return r.departemen; }).filter(Boolean)).size;
    var totGaji = aktif.reduce(function(a, r){ return a + Number(r.gaji || 0); }, 0);
    $("sGaji").textContent = rupiahRingkas(totGaji); $("sGaji").title = rupiah(totGaji);
    $("deptList").innerHTML = bars(countBy(aktif, "departemen", "Tanpa bagian"));
    $("statusList").innerHTML = bars(countBy(aktif, "status_kerja", "Tanpa status"));

    var recent = rows.slice().sort(function(a, b){ return (b.created_at || "").localeCompare(a.created_at || ""); }).slice(0, 5);
    $("recent").innerHTML = recent.length ? recent.map(function(r){
      return '<li><span>' + esc(r.nama) + '<small>' + esc(r.jabatan || "-") + ' | ' + esc(r.departemen || "-") + '</small></span>' +
        '<span class="muted">' + fmtTgl(r.tanggal_masuk) + '</span></li>';
    }).join("") : '<li class="muted">Belum ada pegawai.</li>';

    var depts = Array.from(new Set(rows.map(function(r){ return r.departemen; }).filter(Boolean))).sort();
    var cur = $("fDept").value;
    $("fDept").innerHTML = '<option value="">Semua departemen</option>' +
      depts.map(function(d){ return '<option value="' + esc(d) + '">' + esc(d) + '</option>'; }).join("");
    $("fDept").value = depts.indexOf(cur) >= 0 ? cur : "";
    var bagian = Array.from(new Set(["Bar", "Kasir", "Dapur", "Pelayanan", "Manajemen"].concat(depts)));
    $("deptOpts").innerHTML = bagian.map(function(d){ return '<option value="' + esc(d) + '">'; }).join("");

    var q = $("q").value.trim().toLowerCase(), fd = $("fDept").value, fs = $("fStatus").value, fa = $("fAktif").value;
    var list = rows.filter(function(r){
      if (q && (r.nama + " " + r.nip + " " + r.jabatan).toLowerCase().indexOf(q) < 0) return false;
      if (fd && r.departemen !== fd) return false;
      if (fs && r.status_kerja !== fs) return false;
      if (fa === "1" && !r.aktif) return false;
      if (fa === "0" && r.aktif) return false;
      return true;
    });
    list.sort(function(a, b){
      if (sort.key === "gaji") return (Number(a.gaji) - Number(b.gaji)) * sort.dir;
      var x = a[sort.key] == null ? "" : String(a[sort.key]), y = b[sort.key] == null ? "" : String(b[sort.key]);
      return x.localeCompare(y, "id") * sort.dir;
    });
    $("rows").innerHTML = list.map(function(r){
      return '<tr>' +
        '<td><div class="name">' + esc(r.nama) + '</div><div class="sku">NIP ' + esc(r.nip) + (linked.has(r.id) ? ' | Akun aktif' : '') + '</div></td>' +
        '<td>' + esc(r.jabatan || "-") + '<div class="sku">' + esc(r.departemen || "-") + '</div></td>' +
        '<td><span class="badge ' + (r.status_kerja === "Kontrak" ? "low" : "") + '">' + esc(r.status_kerja) + '</span>' +
          (r.aktif ? "" : ' <span class="badge out">Nonaktif</span>') + '</td>' +
        '<td>' + fmtTgl(r.tanggal_masuk) + '</td>' +
        '<td class="num">' + rupiah(r.gaji) + '</td>' +
        '<td><div class="row-actions"><button data-act="detail" data-id="' + r.id + '">Detail</button><button data-act="edit" data-id="' + r.id + '">Ubah</button>' +
          '<button class="danger" data-act="del" data-id="' + r.id + '">Hapus</button></div></td></tr>';
    }).join("");
    $("empty").hidden = list.length > 0;
  }

  function setView(v){
    $("viewDash").hidden = v !== "dash";
    $("viewPegawai").hidden = v !== "pegawai";
    $("viewAbsensi").hidden = v !== "absensi";
    $("viewJadwal").hidden = v !== "jadwal";
    if (v === "absensi") { $("aTgl").value = $("aTgl").value || todayStr(); loadAbsen(); }
    if (v === "jadwal") loadJadwal();
    $("viewGaji").hidden = v !== "gaji";
    $("viewLaporan").hidden = v !== "laporan";
    if (v === "gaji") { $("gBulan").value = $("gBulan").value || thisMonth(); loadGaji(); }
    if (v === "laporan") loadLaporan();
    document.querySelectorAll(".nav button").forEach(function(b){ b.setAttribute("aria-selected", b.dataset.view === v); });
  }
  document.querySelectorAll(".nav button").forEach(function(b){
    b.addEventListener("click", function(){ setView(b.dataset.view); });
  });

  // ===== Form pegawai =====
  function openForm(r){
    editId = r ? r.id : null;
    $("dlgTitle").textContent = r ? "Ubah pegawai" : "Tambah pegawai";
    $("pNip").value = r ? r.nip : "";
    $("pNama").value = r ? r.nama : "";
    $("pJabatan").value = r ? r.jabatan : "";
    $("pDept").value = r ? r.departemen : "";
    $("pStatus").value = r ? r.status_kerja : "Tetap";
    $("pTgl").value = r ? (r.tanggal_masuk || "") : todayStr();
    $("pEmail").value = r ? r.email : "";
    $("pTelp").value = r ? r.telepon : "";
    $("pGaji").value = r ? r.gaji : 0;
    $("pNik").value = r ? r.nik : ""; $("pJk").value = r ? r.jenis_kelamin : "";
    $("pTmp").value = r ? r.tempat_lahir : ""; $("pTglLahir").value = r ? (r.tanggal_lahir || "") : "";
    $("pNikah").value = r ? r.status_nikah : ""; $("pPend").value = r ? r.pendidikan : "";
    $("pAlamat").value = r ? r.alamat : "";
    $("pDarNama").value = r ? r.kontak_darurat_nama : ""; $("pDarTelp").value = r ? r.kontak_darurat_telepon : "";
    $("pBank").value = r ? r.bank : ""; $("pRek").value = r ? r.no_rekening : "";
    $("pAktif").checked = r ? r.aktif : true;
    $("pErr").textContent = "";
    $("dlg").showModal();
    $("pNip").focus();
  }
  $("btnAdd").addEventListener("click", function(){ openForm(null); });
  $("btnCancel").addEventListener("click", function(){ $("dlg").close(); });

  $("form").addEventListener("submit", function(e){
    e.preventDefault();
    var data = {
      nip: $("pNip").value.trim(), nama: $("pNama").value.trim(),
      jabatan: $("pJabatan").value.trim(), departemen: $("pDept").value.trim(),
      status_kerja: $("pStatus").value, tanggal_masuk: $("pTgl").value || null,
      email: $("pEmail").value.trim(), telepon: $("pTelp").value.trim(),
      gaji: Math.max(0, parseFloat($("pGaji").value) || 0), aktif: $("pAktif").checked,
      nik: $("pNik").value.trim(), jenis_kelamin: $("pJk").value, tempat_lahir: $("pTmp").value.trim(),
      tanggal_lahir: $("pTglLahir").value || null, status_nikah: $("pNikah").value, pendidikan: $("pPend").value,
      alamat: $("pAlamat").value.trim(), kontak_darurat_nama: $("pDarNama").value.trim(),
      kontak_darurat_telepon: $("pDarTelp").value.trim(), bank: $("pBank").value.trim(), no_rekening: $("pRek").value.trim()
    };
    if (data.nik && !/^[0-9]{16}$/.test(data.nik)) { $("pErr").textContent = "NIK harus 16 digit angka."; return; }
    if (!data.nip || !data.nama) { $("pErr").textContent = "NIP dan nama wajib diisi."; return; }
    var wasEdit = editId;
    var req = wasEdit ? db.from("pegawai").update(data).eq("id", wasEdit) : db.from("pegawai").insert(data);
    req.then(function(res){
      if (res.error) {
        $("pErr").textContent = /duplicate|unique/i.test(res.error.message) ? "NIP sudah dipakai pegawai lain." : res.error.message;
        return;
      }
      $("dlg").close();
      toast(wasEdit ? "Perubahan disimpan" : "Pegawai ditambahkan");
      return load();
    });
  });

  $("rows").addEventListener("click", function(e){
    var b = e.target.closest("button[data-act]");
    if (!b) return;
    var r = rows.find(function(x){ return x.id === b.dataset.id; });
    if (!r) return;
    if (b.dataset.act === "detail") { showDetail(r); return; }
    if (b.dataset.act === "edit") { openForm(r); return; }
    if (!confirm("Hapus data “" + r.nama + "”? Tindakan ini tidak bisa dibatalkan.")) return;
    db.from("pegawai").delete().eq("id", r.id).then(function(res){
      if (res.error) { toast("Gagal menghapus: " + res.error.message); return; }
      toast("Data pegawai dihapus");
      return load();
    });
  });

  ["q", "fDept", "fStatus", "fAktif"].forEach(function(id){ $(id).addEventListener("input", render); });
  document.querySelectorAll("th button[data-sort]").forEach(function(b){
    b.addEventListener("click", function(){
      var k = b.dataset.sort;
      sort.dir = sort.key === k ? -sort.dir : 1;
      sort.key = k;
      render();
    });
  });

  // ===== Absensi dan jadwal kerja =====
  var SHIFTS = { Pagi: ["07:00", "15:00"], Siang: ["11:00", "19:00"], Malam: ["15:00", "23:00"], Libur: null };
  var TOLERANSI = 15;
  var absDate = todayStr(), absen = [], jadwalAbs = [], jadwal = [], absToday = [];
  function parseD(s){ return new Date(s + "T00:00:00"); }
  function fmtD(d){ return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function addDays(s, n){ var d = parseD(s); d.setDate(d.getDate() + n); return fmtD(d); }
  function mondayOf(s){ var d = parseD(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return fmtD(d); }
  function fmtJam(ts){ return ts ? new Date(ts).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "-"; }
  var weekStart = mondayOf(todayStr());
  function aktifSorted(){
    return rows.filter(function(r){ return r.aktif; }).sort(function(a, b){ return a.nama.localeCompare(b.nama, "id"); });
  }

  function loadToday(){
    return db.from("absensi").select("pegawai_id,status").eq("tanggal", todayStr()).then(function(res){
      absToday = res.error ? [] : (res.data || []);
      $("sHadir").textContent = absToday.filter(function(a){ return a.status === "Hadir" || a.status === "Terlambat"; }).length;
    });
  }

  // --- Absensi ---
  function loadAbsen(){
    absDate = $("aTgl").value || absDate; $("aTgl").value = absDate;
    return Promise.all([
      db.from("absensi").select("*").eq("tanggal", absDate),
      db.from("jadwal").select("*").eq("tanggal", absDate)
    ]).then(function(r){
      if (r[0].error || r[1].error) toast("Gagal memuat absensi. Sudah menjalankan schema-absensi.sql?");
      absen = r[0].data || []; jadwalAbs = r[1].data || [];
      renderAbsen();
    });
  }
  function renderAbsen(){
    var aktif = aktifSorted(), cnt = { Hadir: 0, Terlambat: 0, Izin: 0, Sakit: 0, Alpa: 0 };
    absen.forEach(function(a){ if (cnt[a.status] != null) cnt[a.status]++; });
    var belum = aktif.filter(function(p){ return !absen.some(function(a){ return a.pegawai_id === p.id; }); }).length;
    $("aStats").innerHTML = [["Hadir", cnt.Hadir], ["Terlambat", cnt.Terlambat], ["Izin atau sakit", cnt.Izin + cnt.Sakit], ["Alpa", cnt.Alpa], ["Belum diabsen", belum]]
      .map(function(x){ return '<div class="stat"><b>' + x[1] + '</b><span>' + x[0] + '</span></div>'; }).join("");
    $("aRows").innerHTML = aktif.map(function(p){
      var a = absen.find(function(x){ return x.pegawai_id === p.id; });
      var j = jadwalAbs.find(function(x){ return x.pegawai_id === p.id; });
      var jt = j ? (SHIFTS[j.shift] ? j.shift + " " + SHIFTS[j.shift][0] + "–" + SHIFTS[j.shift][1] : "Libur") : "-";
      var opts = ["", "Hadir", "Terlambat", "Izin", "Sakit", "Alpa"].map(function(s){
        return '<option value="' + s + '"' + ((a ? a.status : "") === s ? " selected" : "") + '>' + (s || "Belum diabsen") + '</option>';
      }).join("");
      return '<tr><td><div class="name">' + esc(p.nama) + '</div><div class="sku">' + esc(p.jabatan || "-") + '</div></td>' +
        '<td>' + esc(jt) + '</td>' +
        '<td><select class="stsel" data-pid="' + p.id + '" aria-label="Status ' + esc(p.nama) + '">' + opts + '</select></td>' +
        '<td>' + fmtJam(a && a.jam_masuk) + '</td><td>' + fmtJam(a && a.jam_keluar) + '</td>' +
        '<td><div class="row-actions"><button data-aa="in" data-pid="' + p.id + '">Masuk</button>' +
        '<button data-aa="out" data-pid="' + p.id + '">Pulang</button></div></td></tr>';
    }).join("");
    $("aEmpty").hidden = aktif.length > 0;
  }
  function saveAbsen(pid, patch){
    var a = absen.find(function(x){ return x.pegawai_id === pid; });
    var req = a ? db.from("absensi").update(patch).eq("id", a.id)
                : db.from("absensi").insert(Object.assign({ pegawai_id: pid, tanggal: absDate }, patch));
    return req.then(function(res){
      if (res.error) { toast("Gagal menyimpan absensi: " + res.error.message); return; }
      return Promise.all([loadAbsen(), loadToday()]);
    });
  }
  function terlambat(pid, now){
    var j = jadwalAbs.find(function(x){ return x.pegawai_id === pid; }), sh = j && SHIFTS[j.shift];
    if (!sh) return false;
    var p = sh[0].split(":");
    return now.getHours() * 60 + now.getMinutes() > parseInt(p[0], 10) * 60 + parseInt(p[1], 10) + TOLERANSI;
  }
  $("aRows").addEventListener("click", function(e){
    var b = e.target.closest("button[data-aa]");
    if (!b) return;
    if (absDate !== todayStr()) { toast("Jam masuk dan pulang hanya bisa dicatat untuk hari ini."); return; }
    var pid = b.dataset.pid, now = new Date(), a = absen.find(function(x){ return x.pegawai_id === pid; });
    if (b.dataset.aa === "in") {
      if (a && a.jam_masuk) { toast("Jam masuk sudah tercatat."); return; }
      saveAbsen(pid, { jam_masuk: now.toISOString(), status: terlambat(pid, now) ? "Terlambat" : "Hadir" });
    } else {
      if (!a || !a.jam_masuk) { toast("Catat jam masuk dulu."); return; }
      if (a.jam_keluar) { toast("Jam pulang sudah tercatat."); return; }
      saveAbsen(pid, { jam_keluar: now.toISOString() });
    }
  });
  $("aRows").addEventListener("change", function(e){
    var s = e.target.closest("select[data-pid]");
    if (!s) return;
    var a = absen.find(function(x){ return x.pegawai_id === s.dataset.pid; });
    if (!s.value) {
      if (a) db.from("absensi").delete().eq("id", a.id).then(function(){ loadAbsen(); loadToday(); });
      return;
    }
    saveAbsen(s.dataset.pid, { status: s.value });
  });
  $("aTgl").addEventListener("input", loadAbsen);
  $("aHariIni").addEventListener("click", function(){ $("aTgl").value = todayStr(); loadAbsen(); });

  // --- Jadwal kerja ---
  function loadJadwal(){
    return db.from("jadwal").select("*").gte("tanggal", weekStart).lte("tanggal", addDays(weekStart, 6)).then(function(res){
      if (res.error) toast("Gagal memuat jadwal. Sudah menjalankan schema-absensi.sql?");
      jadwal = res.data || [];
      renderJadwal();
    });
  }
  function renderJadwal(){
    var days = [], nm = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"], i;
    for (i = 0; i < 7; i++) days.push(addDays(weekStart, i));
    $("jLabel").textContent = fmtTgl(days[0]) + " sampai " + fmtTgl(days[6]);
    $("jHead").innerHTML = '<tr><th>Pegawai</th>' + days.map(function(d, k){
      return '<th>' + nm[k] + '<div class="sku">' + parseD(d).getDate() + '</div></th>';
    }).join("") + '</tr>';
    var aktif = aktifSorted();
    $("jRows").innerHTML = aktif.map(function(p){
      return '<tr><td><div class="name">' + esc(p.nama) + '</div></td>' + days.map(function(d){
        var j = jadwal.find(function(x){ return x.pegawai_id === p.id && x.tanggal === d; }), cur = j ? j.shift : "";
        return '<td><select class="jsel" data-pid="' + p.id + '" data-d="' + d + '" aria-label="Shift ' + esc(p.nama) + ' ' + d + '">' +
          ["", "Pagi", "Siang", "Malam", "Libur"].map(function(s){
            return '<option value="' + s + '"' + (cur === s ? " selected" : "") + '>' + (s || "-") + '</option>';
          }).join("") + '</select></td>';
      }).join("") + '</tr>';
    }).join("");
    $("jEmpty").hidden = aktif.length > 0;
  }
  $("jRows").addEventListener("change", function(e){
    var s = e.target.closest("select[data-pid]");
    if (!s) return;
    var pid = s.dataset.pid, d = s.dataset.d;
    var j = jadwal.find(function(x){ return x.pegawai_id === pid && x.tanggal === d; });
    var req = !s.value ? (j ? db.from("jadwal").delete().eq("id", j.id) : null)
      : j ? db.from("jadwal").update({ shift: s.value }).eq("id", j.id)
          : db.from("jadwal").insert({ pegawai_id: pid, tanggal: d, shift: s.value });
    if (!req) return;
    req.then(function(res){
      if (res.error) toast("Gagal menyimpan jadwal: " + res.error.message);
      loadJadwal();
    });
  });
  $("jPrev").addEventListener("click", function(){ weekStart = addDays(weekStart, -7); loadJadwal(); });
  $("jNext").addEventListener("click", function(){ weekStart = addDays(weekStart, 7); loadJadwal(); });
  $("jIni").addEventListener("click", function(){ weekStart = mondayOf(todayStr()); loadJadwal(); });

  // ===== Penggajian dan laporan =====
  var HARI_KERJA = 26;
  var gajiRows = [], lastLap = "";
  function thisMonth(){ return todayStr().slice(0, 7); }
  function monthRange(per){ var p = per.split("-"); return [per + "-01", fmtD(new Date(+p[0], +p[1], 0))]; }
  function bulanLabel(per){ var p = per.split("-"); return new Date(+p[0], +p[1] - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" }); }
  function fmtFull(d){ return new Date(d).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }); }
  function userName(){ return ($("portal").hidden ? $("userLabel") : $("pUser")).textContent.replace(/^Halo, /, "").replace(/ \(Admin\)$/, ""); }
  function namaPegawai(id){ var p = rows.find(function(x){ return x.id === id; }); return p ? p.nama : "Pegawai dihapus"; }
  function byNama(a, b){ return namaPegawai(a.pegawai_id).localeCompare(namaPegawai(b.pegawai_id), "id"); }
  function printHtml(html, pageCss){
    $("pageStyle").textContent = pageCss;
    $("printArea").innerHTML = html;
    window.print();
  }
  window.addEventListener("afterprint", function(){ $("printArea").innerHTML = ""; });

  // --- Penggajian ---
  function loadGaji(){
    var per = $("gBulan").value || thisMonth(); $("gBulan").value = per;
    return db.from("gaji").select("*").eq("periode", per).then(function(res){
      if (res.error) toast("Gagal memuat gaji. Sudah menjalankan schema-gaji.sql?");
      gajiRows = res.data || [];
      renderGaji();
    });
  }
  function nIn(g, f){
    return '<input class="gin" type="number" min="0" step="any" data-id="' + g.id + '" data-f="' + f + '" value="' + Number(g[f]) + '"' +
      (g.status === "Dibayar" ? " disabled" : "") + ' aria-label="' + f.replace("_", " ") + '">';
  }
  function renderGaji(){
    var list = gajiRows.slice().sort(byNama);
    var total = list.reduce(function(s, g){ return s + Number(g.total); }, 0);
    var bayar = list.filter(function(g){ return g.status === "Dibayar"; }).length;
    $("gStats").innerHTML = [["Slip gaji", list.length], ["Total gaji bersih", rupiahRingkas(total)], ["Sudah dibayar", bayar], ["Belum dibayar", list.length - bayar]]
      .map(function(x){ return '<div class="stat"><b>' + x[1] + '</b><span>' + x[0] + '</span></div>'; }).join("");
    $("gRows").innerHTML = list.map(function(g){
      var paid = g.status === "Dibayar";
      return '<tr><td><div class="name">' + esc(namaPegawai(g.pegawai_id)) + '</div><div class="sku">Alpa ' + g.alpa + ' hari</div></td>' +
        '<td class="num">' + rupiah(g.gaji_pokok) + '</td>' +
        '<td class="num">' + nIn(g, "tunjangan") + '</td><td class="num">' + nIn(g, "bonus") + '</td>' +
        '<td class="num">' + nIn(g, "potongan_alpa") + '</td><td class="num">' + nIn(g, "potongan_lain") + '</td>' +
        '<td class="num"><b>' + rupiah(g.total) + '</b></td>' +
        '<td><span class="badge ' + (paid ? "" : "low") + '">' + g.status + '</span></td>' +
        '<td><div class="row-actions"><button data-ga="' + (paid ? "unpay" : "pay") + '" data-id="' + g.id + '">' + (paid ? "Batalkan" : "Bayar") + '</button>' +
        '<button data-ga="slip" data-id="' + g.id + '">Slip</button></div></td></tr>';
    }).join("");
    $("gEmpty").hidden = list.length > 0;
  }
  function hitungGaji(){
    var per = $("gBulan").value;
    if (!per) { toast("Pilih bulan dulu."); return; }
    var ada = new Set(gajiRows.map(function(g){ return g.pegawai_id; }));
    var baru = aktifSorted().filter(function(p){ return !ada.has(p.id); });
    if (!baru.length) { toast("Semua pegawai aktif sudah punya slip gaji periode ini."); return; }
    var rg = monthRange(per);
    db.from("absensi").select("pegawai_id").eq("status", "Alpa").gte("tanggal", rg[0]).lte("tanggal", rg[1]).then(function(res){
      if (res.error) { toast("Gagal membaca absensi: " + res.error.message); return; }
      var alpa = {};
      (res.data || []).forEach(function(a){ alpa[a.pegawai_id] = (alpa[a.pegawai_id] || 0) + 1; });
      var recs = baru.map(function(p){
        var n = alpa[p.id] || 0, gp = Number(p.gaji) || 0;
        return { pegawai_id: p.id, periode: per, gaji_pokok: gp, alpa: n, potongan_alpa: Math.round(gp / HARI_KERJA * n) };
      });
      return db.from("gaji").insert(recs).then(function(r2){
        if (r2.error) { toast("Gagal membuat slip: " + r2.error.message); return; }
        toast(recs.length + " slip gaji dibuat");
        return loadGaji();
      });
    });
  }
  function slipHtml(g){
    var p = rows.find(function(x){ return x.id === g.pegawai_id; }) || {};
    function r(l, v, b){ return '<tr><td>' + l + '</td><td class="num">' + (b ? '<b>' + v + '</b>' : v) + '</td></tr>'; }
    return '<div class="lap"><h1>Slip Gaji</h1><p>Coffee Shop | Periode: ' + bulanLabel(g.periode) + '</p>' +
      '<p>Nama: ' + esc(p.nama || "-") + ' | NIP: ' + esc(p.nip || "-") + '</p>' +
      '<p>Jabatan: ' + esc(p.jabatan || "-") + ' | Bagian: ' + esc(p.departemen || "-") + '</p>' +
      '<table><thead><tr><th>Komponen</th><th class="num">Jumlah</th></tr></thead><tbody>' +
      r("Gaji pokok", rupiah(g.gaji_pokok)) + r("Tunjangan", rupiah(g.tunjangan)) + r("Bonus", rupiah(g.bonus)) +
      r("Potongan alpa (" + g.alpa + " hari)", "- " + rupiah(g.potongan_alpa)) + r("Potongan lain", "- " + rupiah(g.potongan_lain)) +
      r("Total diterima", rupiah(g.total), true) + '</tbody></table>' +
      '<p class="sum">Status: ' + g.status + (g.dibayar_pada ? " (" + fmtTgl(g.dibayar_pada) + ")" : "") + '</p>' +
      '<p style="margin-top:36px">Dicetak: ' + fmtFull(new Date()) + ' oleh ' + esc(userName()) + '</p></div>';
  }
  $("gHitung").addEventListener("click", hitungGaji);
  $("gBulan").addEventListener("input", loadGaji);
  $("gRows").addEventListener("change", function(e){
    var i = e.target.closest("input[data-f]");
    if (!i) return;
    var patch = {}; patch[i.dataset.f] = Math.max(0, parseFloat(i.value) || 0);
    db.from("gaji").update(patch).eq("id", i.dataset.id).then(function(res){
      if (res.error) toast("Gagal menyimpan: " + res.error.message);
      loadGaji();
    });
  });
  $("gRows").addEventListener("click", function(e){
    var b = e.target.closest("button[data-ga]");
    if (!b) return;
    var g = gajiRows.find(function(x){ return x.id === b.dataset.id; });
    if (!g) return;
    if (b.dataset.ga === "slip") { printHtml(slipHtml(g), "@page{size:A5;margin:12mm}"); return; }
    var patch = b.dataset.ga === "pay" ? { status: "Dibayar", dibayar_pada: todayStr() } : { status: "Draf", dibayar_pada: null };
    db.from("gaji").update(patch).eq("id", g.id).then(function(res){
      if (res.error) toast("Gagal memperbarui status: " + res.error.message);
      else toast(b.dataset.ga === "pay" ? "Ditandai dibayar" : "Pembayaran dibatalkan");
      loadGaji();
    });
  });

  // --- Laporan ---
  function lapHead(t, sub){
    return '<h1>' + t + '</h1><p>Coffee Shop | Dicetak: ' + fmtFull(new Date()) + ' oleh ' + esc(userName()) + '</p>' + (sub ? '<p>' + esc(sub) + '</p>' : '');
  }
  function tbl(heads, body){
    return '<table><thead><tr>' + heads.map(function(h){ return '<th' + (h[1] ? ' class="num"' : '') + '>' + h[0] + '</th>'; }).join("") + '</tr></thead><tbody>' + body + '</tbody></table>';
  }
  function buildLaporan(jenis, per){
    var sorted = rows.slice().sort(function(a, b){ return (a.departemen || "").localeCompare(b.departemen || "", "id") || a.nama.localeCompare(b.nama, "id"); });
    if (jenis === "pegawai") {
      var tot = 0, ak = 0;
      var body = sorted.map(function(p, i){
        if (p.aktif) { ak++; tot += Number(p.gaji) || 0; }
        return '<tr><td>' + (i + 1) + '</td><td>' + esc(p.nip) + '</td><td>' + esc(p.nama) + '</td><td>' + esc(p.jabatan || "-") + '</td><td>' + esc(p.departemen || "-") +
          '</td><td>' + esc(p.status_kerja) + '</td><td>' + fmtTgl(p.tanggal_masuk) + '</td><td class="num">' + rupiah(p.gaji) + '</td><td>' + (p.aktif ? "Aktif" : "Nonaktif") + '</td></tr>';
      }).join("");
      return Promise.resolve('<div class="lap">' + lapHead("Laporan Data Pegawai") +
        tbl([["No"], ["NIP"], ["Nama"], ["Jabatan"], ["Bagian"], ["Status"], ["Tgl masuk"], ["Gaji pokok", 1], ["Keaktifan"]], body) +
        '<p class="sum">Total pegawai: ' + sorted.length + ' | Aktif: ' + ak + ' | Gaji pokok pegawai aktif: ' + rupiah(tot) + '</p></div>');
    }
    var rg = monthRange(per), sub = "Periode: " + bulanLabel(per);
    var gagal = '<div class="lap"><p>Gagal memuat data. Sudah menjalankan schema-absensi.sql dan schema-gaji.sql?</p></div>';
    if (jenis === "absensi") {
      return db.from("absensi").select("pegawai_id,status").gte("tanggal", rg[0]).lte("tanggal", rg[1]).then(function(res){
        if (res.error) return gagal;
        var c = {};
        (res.data || []).forEach(function(a){
          var o = c[a.pegawai_id] = c[a.pegawai_id] || { Hadir: 0, Terlambat: 0, Izin: 0, Sakit: 0, Alpa: 0 };
          o[a.status]++;
        });
        var body = sorted.map(function(p, i){
          var o = c[p.id] || { Hadir: 0, Terlambat: 0, Izin: 0, Sakit: 0, Alpa: 0 };
          return '<tr><td>' + (i + 1) + '</td><td>' + esc(p.nama) + '</td><td>' + esc(p.departemen || "-") + '</td><td class="num">' + o.Hadir +
            '</td><td class="num">' + o.Terlambat + '</td><td class="num">' + o.Izin + '</td><td class="num">' + o.Sakit + '</td><td class="num">' + o.Alpa + '</td></tr>';
        }).join("");
        return '<div class="lap">' + lapHead("Rekap Absensi Bulanan", sub) +
          tbl([["No"], ["Nama"], ["Bagian"], ["Hadir", 1], ["Terlambat", 1], ["Izin", 1], ["Sakit", 1], ["Alpa", 1]], body) + '</div>';
      });
    }
    return db.from("gaji").select("*").eq("periode", per).then(function(res){
      if (res.error) return gagal;
      var list = (res.data || []).slice().sort(byNama), tot = 0;
      var body = list.map(function(g, i){
        tot += Number(g.total);
        return '<tr><td>' + (i + 1) + '</td><td>' + esc(namaPegawai(g.pegawai_id)) + '</td><td class="num">' + rupiah(g.gaji_pokok) + '</td><td class="num">' + rupiah(g.tunjangan) +
          '</td><td class="num">' + rupiah(g.bonus) + '</td><td class="num">' + rupiah(Number(g.potongan_alpa) + Number(g.potongan_lain)) +
          '</td><td class="num">' + rupiah(g.total) + '</td><td>' + g.status + '</td></tr>';
      }).join("");
      return '<div class="lap">' + lapHead("Rekap Penggajian Bulanan", sub) + (list.length
        ? tbl([["No"], ["Nama"], ["Gaji pokok", 1], ["Tunjangan", 1], ["Bonus", 1], ["Potongan", 1], ["Total", 1], ["Status"]], body) +
          '<p class="sum">Total gaji bersih: ' + rupiah(tot) + ' (' + list.length + ' pegawai)</p>'
        : '<p>Belum ada slip gaji untuk periode ini. Buat dulu di menu Penggajian.</p>') + '</div>';
    });
  }
  function loadLaporan(){
    var per = $("lBulan").value || thisMonth(); $("lBulan").value = per;
    $("lBulan").hidden = $("lJenis").value === "pegawai";
    return buildLaporan($("lJenis").value, per).then(function(html){ lastLap = html; $("lOut").innerHTML = html; });
  }
  $("lJenis").addEventListener("input", loadLaporan);
  $("lBulan").addEventListener("input", loadLaporan);
  $("lCetak").addEventListener("click", function(){
    if (!lastLap) { toast("Laporan belum siap."); return; }
    printHtml(lastLap, "@page{size:A4 landscape;margin:12mm}");
  });

  function loadAkun(){
    return db.from("profil").select("pegawai_id").not("pegawai_id", "is", null).then(function(res){
      linked = new Set((res.data || []).map(function(x){ return x.pegawai_id; }));
      render();
    });
  }

  // ===== Detail data pegawai =====
  function detailHtml(p){
    var lahir = (p.tempat_lahir || p.tanggal_lahir) ? (p.tempat_lahir || "-") + ", " + fmtTgl(p.tanggal_lahir) : "";
    var darurat = p.kontak_darurat_nama ? p.kontak_darurat_nama + (p.kontak_darurat_telepon ? " (" + p.kontak_darurat_telepon + ")" : "") : p.kontak_darurat_telepon;
    var rek = p.bank || p.no_rekening ? [p.bank, p.no_rekening].filter(Boolean).join(" - ") : "";
    var f = [["NIP", p.nip], ["Nama lengkap", p.nama], ["NIK", p.nik], ["Jenis kelamin", p.jenis_kelamin], ["Tempat, tanggal lahir", lahir],
      ["Status pernikahan", p.status_nikah], ["Pendidikan terakhir", p.pendidikan], ["Alamat", p.alamat], ["Email", p.email], ["Telepon", p.telepon],
      ["Kontak darurat", darurat], ["Jabatan", p.jabatan], ["Bagian", p.departemen], ["Status kerja", p.status_kerja],
      ["Tanggal masuk", fmtTgl(p.tanggal_masuk)], ["Keaktifan", p.aktif ? "Aktif" : "Nonaktif"], ["Rekening gaji", rek], ["Gaji pokok", rupiah(p.gaji)]];
    return '<dl class="dl">' + f.map(function(x){ return '<div><dt>' + x[0] + '</dt><dd>' + esc(x[1] || "-") + '</dd></div>'; }).join("") + '</dl>';
  }
  function showDetail(r){
    $("dBody").innerHTML = detailHtml(r);
    $("dUbah").dataset.id = r.id;
    $("dlgD").showModal();
  }
  $("dTutup").addEventListener("click", function(){ $("dlgD").close(); });
  $("dUbah").addEventListener("click", function(){
    var r = rows.find(function(x){ return x.id === $("dUbah").dataset.id; });
    $("dlgD").close();
    if (r) openForm(r);
  });

  // ===== Autentikasi dan peran =====
  var chosenRole = "admin", role = null, linked = new Set();
  function showTab(which){
    var isLogin = which === "login";
    $("loginForm").hidden = !isLogin;
    $("regForm").hidden = isLogin;
    $("tabLogin").setAttribute("aria-selected", isLogin);
    $("tabReg").setAttribute("aria-selected", !isLogin);
    $("lErr").textContent = ""; $("rErr").textContent = "";
  }
  function applyRoleUI(){
    var adm = chosenRole === "admin";
    $("roleAdmin").setAttribute("aria-selected", adm);
    $("rolePegawai").setAttribute("aria-selected", !adm);
    document.querySelectorAll("[data-role]").forEach(function(el){ el.hidden = el.dataset.role !== chosenRole; });
    $("rNip").required = !adm;
    $("authHint").textContent = adm ? "Admin pertama mendaftar tanpa kode. Setelah ada admin, pendaftaran admin baru ditutup."
      : "Pendaftaran pegawai memerlukan NIP dan email yang sudah dicatat admin.";
    $("lErr").textContent = ""; $("rErr").textContent = "";
  }
  $("tabLogin").addEventListener("click", function(){ showTab("login"); });
  $("tabReg").addEventListener("click", function(){ showTab("reg"); });
  $("roleAdmin").addEventListener("click", function(){ chosenRole = "admin"; applyRoleUI(); });
  $("rolePegawai").addEventListener("click", function(){ chosenRole = "pegawai"; applyRoleUI(); });

  function deny(msg){
    return db.auth.signOut().then(function(){ $("lErr").textContent = msg; $("rErr").textContent = msg; });
  }
  function enter(user, expect){
    return db.from("profil").select("role,nama,pegawai_id").eq("id", user.id).maybeSingle().then(function(res){
      var pr = res.data;
      if (res.error || !pr) {
        var gagal = "Akun ini belum terdaftar sebagai admin atau pegawai. Hubungi admin.";
        if (expect === "pegawai") return deny(gagal);
        return db.rpc("jadikan_admin_pertama").then(function(r){ return r.data === true ? enter(user, expect) : deny(gagal); });
      }
      if (expect && pr.role !== expect) return deny("Akun ini terdaftar sebagai " + pr.role + ". Pilih peran " + pr.role + " di atas.");
      role = pr.role;
      var nama = pr.nama || (user.user_metadata || {}).nama || user.email;
      $("auth").hidden = true;
      if (role === "admin") {
        $("userLabel").textContent = "Halo, " + nama + " (Admin)";
        $("app").hidden = false; $("portal").hidden = true;
        setView("dash"); load();
      } else {
        $("pUser").textContent = "Halo, " + nama;
        $("portal").hidden = false; $("app").hidden = true;
        setPv("home"); loadPortal();
      }
    });
  }
  function logout(){
    db.auth.signOut().then(function(){
      rows = []; role = null;
      ["dlg", "dlgT"].forEach(function(id){ var d = $(id); if (d && d.open) d.close(); });
      $("app").hidden = true; $("portal").hidden = true; $("auth").hidden = false;
      $("loginForm").reset(); $("regForm").reset();
      showTab("login"); applyRoleUI();
      $("lUser").focus();
    });
  }
  $("btnLogout").addEventListener("click", logout);
  $("pLogout").addEventListener("click", logout);

  $("regForm").addEventListener("submit", function(e){
    e.preventDefault();
    var err = $("rErr");
    if (!db) { err.textContent = NOT_CONFIGURED; return; }
    var pass = $("rPass").value;
    if (pass.length < 6) { err.textContent = "Kata sandi minimal 6 karakter."; return; }
    if (pass !== $("rPass2").value) { err.textContent = "Kata sandi dan pengulangannya belum sama."; return; }
    var meta = { nama: $("rNama").value.trim(), peran: chosenRole };
    if (chosenRole !== "admin") meta.nip = $("rNip").value.trim();
    var peran = chosenRole;
    err.textContent = "Membuat akun...";
    db.auth.signUp({ email: $("rUser").value.trim(), password: pass, options: { data: meta } }).then(function(res){
      if (res.error) {
        err.textContent = /database error/i.test(res.error.message)
          ? (peran === "admin" ? "Pendaftaran admin ditutup karena sudah ada admin. Minta admin yang ada untuk menambahkan akunmu." : "NIP dan email tidak cocok dengan data pegawai, atau pegawai ini sudah punya akun.")
          : res.error.message;
        return;
      }
      if (res.data.session) { err.textContent = ""; return enter(res.data.user, peran).then(function(){ toast("Akun berhasil dibuat"); }); }
      err.textContent = "Akun dibuat. Cek email untuk konfirmasi, lalu masuk.";
    });
  });

  $("loginForm").addEventListener("submit", function(e){
    e.preventDefault();
    var err = $("lErr");
    if (!db) { err.textContent = NOT_CONFIGURED; return; }
    err.textContent = "Memeriksa...";
    db.auth.signInWithPassword({ email: $("lUser").value.trim(), password: $("lPass").value }).then(function(res){
      if (res.error) {
        err.textContent = /confirm/i.test(res.error.message) ? "Email belum dikonfirmasi. Cek kotak masuk emailmu." : "Email atau kata sandi salah.";
        return;
      }
      err.textContent = "";
      return enter(res.data.user, chosenRole);
    });
  });

  // ===== Portal pegawai (hanya baca) =====
  var pWeek = mondayOf(todayStr()), pJadwal = [], pSlip = [];
  function setPv(v){
    $("pvHome").hidden = v !== "home"; $("pvAbs").hidden = v !== "abs"; $("pvSlip").hidden = v !== "slip";
    document.querySelectorAll("[data-pv]").forEach(function(b){ b.setAttribute("aria-selected", b.dataset.pv === v); });
    if (v === "abs") { $("paBulan").value = $("paBulan").value || thisMonth(); loadPAbs(); }
    if (v === "slip") loadPSlip();
  }
  document.querySelectorAll("[data-pv]").forEach(function(b){ b.addEventListener("click", function(){ setPv(b.dataset.pv); }); });

  function loadPortal(){
    return db.from("pegawai").select("*").then(function(res){
      rows = res.data || [];
      var p = rows[0];
      $("pProfil").innerHTML = p ? [["Jabatan", p.jabatan || "-"], ["Bagian", p.departemen || "-"], ["Status kerja", p.status_kerja], ["Tanggal masuk", fmtTgl(p.tanggal_masuk)]]
        .map(function(x){ return '<div class="stat"><b style="font-size:1.25rem">' + esc(x[1]) + '</b><span>' + x[0] + '</span></div>'; }).join("")
        : '<p class="muted">Data pegawai tidak ditemukan. Hubungi admin.</p>';
      $("pDetail").innerHTML = p ? detailHtml(p) : "";
      return loadPJadwal();
    });
  }
  function loadPJadwal(){
    return db.from("jadwal").select("*").gte("tanggal", pWeek).lte("tanggal", addDays(pWeek, 6)).then(function(res){
      pJadwal = res.data || [];
      var days = [], nm = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"], i;
      for (i = 0; i < 7; i++) days.push(addDays(pWeek, i));
      $("pjLabel").textContent = fmtTgl(days[0]) + " sampai " + fmtTgl(days[6]);
      $("pjHead").innerHTML = '<tr>' + days.map(function(d, k){ return '<th>' + nm[k] + '<div class="sku">' + parseD(d).getDate() + '</div></th>'; }).join("") + '</tr>';
      $("pjRows").innerHTML = '<tr>' + days.map(function(d){
        var j = pJadwal.find(function(x){ return x.tanggal === d; }), sh = j ? j.shift : "";
        return '<td>' + (sh ? (SHIFTS[sh] ? sh + '<div class="sku">' + SHIFTS[sh][0] + '–' + SHIFTS[sh][1] + '</div>' : "Libur") : "-") + '</td>';
      }).join("") + '</tr>';
    });
  }
  $("pjPrev").addEventListener("click", function(){ pWeek = addDays(pWeek, -7); loadPJadwal(); });
  $("pjNext").addEventListener("click", function(){ pWeek = addDays(pWeek, 7); loadPJadwal(); });
  $("pjIni").addEventListener("click", function(){ pWeek = mondayOf(todayStr()); loadPJadwal(); });

  function loadPAbs(){
    var per = $("paBulan").value || thisMonth(), rg = monthRange(per);
    return db.from("absensi").select("*").gte("tanggal", rg[0]).lte("tanggal", rg[1]).order("tanggal").then(function(res){
      var list = res.data || [], c = { Hadir: 0, Terlambat: 0, Izin: 0, Sakit: 0, Alpa: 0 };
      list.forEach(function(a){ if (c[a.status] != null) c[a.status]++; });
      $("paStats").innerHTML = [["Hadir", c.Hadir], ["Terlambat", c.Terlambat], ["Izin atau sakit", c.Izin + c.Sakit], ["Alpa", c.Alpa]]
        .map(function(x){ return '<div class="stat"><b>' + x[1] + '</b><span>' + x[0] + '</span></div>'; }).join("");
      $("paRows").innerHTML = list.map(function(a){
        return '<tr><td>' + fmtTgl(a.tanggal) + '</td><td><span class="badge ' + (a.status === "Hadir" ? "" : (a.status === "Alpa" ? "out" : "low")) + '">' + a.status + '</span></td><td>' +
          fmtJam(a.jam_masuk) + '</td><td>' + fmtJam(a.jam_keluar) + '</td></tr>';
      }).join("");
      $("paEmpty").hidden = list.length > 0;
    });
  }
  $("paBulan").addEventListener("input", loadPAbs);

  function loadPSlip(){
    return db.from("gaji").select("*").order("periode", { ascending: false }).then(function(res){
      pSlip = res.data || [];
      $("psRows").innerHTML = pSlip.map(function(g){
        return '<tr><td class="name">' + bulanLabel(g.periode) + '</td><td class="num">' + rupiah(g.gaji_pokok) + '</td><td class="num"><b>' + rupiah(g.total) + '</b></td>' +
          '<td>' + fmtTgl(g.dibayar_pada) + '</td><td><div class="row-actions"><button data-id="' + g.id + '">Slip</button></div></td></tr>';
      }).join("");
      $("psEmpty").hidden = pSlip.length > 0;
    });
  }
  $("psRows").addEventListener("click", function(e){
    var b = e.target.closest("button[data-id]");
    var g = b && pSlip.find(function(x){ return x.id === b.dataset.id; });
    if (g) printHtml(slipHtml(g), "@page{size:A5;margin:12mm}");
  });

  // ===== Mulai =====
  applyRoleUI();
  if (!db) { $("lErr").textContent = NOT_CONFIGURED; }
  else {
    db.auth.getSession().then(function(r){
      if (r.data && r.data.session) enter(r.data.session.user, null);
    });
  }
})();
