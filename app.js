(() => {
  'use strict';

  const STORAGE_KEY = 'bicrim_san_javier_guia_detenido_v2';
  const SIG_STORAGE_KEY = 'bicrim_san_javier_guia_firma_v2';
  const HISTORY_STORAGE_KEY = 'bicrim_san_javier_guia_historial_v1';
  const ACTA_BRIDGE_STORAGE_KEY = 'guia_ingreso_detenido_actual';
  const ACTA_BRIDGE_HISTORY_KEY = 'ingresos_detenidos';
  const ACTA_BRIDGE_CHANNEL = 'pdi_ingreso_detenido';
  const ACTA_URL_PATH = '../acta-derechos-arrestado/index.html';

  const MONTHS_ES = [
    'ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO',
    'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'
  ];

  const FIELD_IDS = [
    'tipoIngreso',
    'infopol', 'remisoria', 'ordenEgreso',
    'fechaDia', 'fechaMes', 'fechaAnio',
    'horaHH', 'horaMM',
    'nombresApellidos', 'nombresSupuesto', 'apodos', 'nacionalidad',
    'lugarNacimiento', 'nacDia', 'nacMes', 'nacAnio', 'edad',
    'nombrePadre', 'nombreMadre',
    'cedulaIdentidad', 'escolaridad', 'prontuarioPenal', 'prontuarioDetalle',
    'profesionOficio', 'lugarTrabajo', 'estadoCivil',
    'nombreConyuge', 'nombreConviviente',
    'domicilio', 'comuna', 'fono',
    'detenidoPor', 'ruc', 'rit', 'rol', 'fechaOrden',
    'tribunal', 'deudaAlimentos', 'lugarDetencion',
    'oficialAprehensor', 'asetecTipo', 'asetec', 'avisaA'
  ];

  // DOM References
  const form = document.getElementById('guiaForm');
  const tipoIngresoEl = document.getElementById('tipoIngreso');
  const sec2TitleEl = document.getElementById('sec2Title');
  const prontuarioPenalEl = document.getElementById('prontuarioPenal');
  const prontuarioDetalleEl = document.getElementById('prontuarioDetalle');
  const asetecTipoEl = document.getElementById('asetecTipo');
  const asetecEl = document.getElementById('asetec');
  const saveStatus = document.getElementById('saveStatus');

  const btnNow = document.getElementById('btnNow');
  const btnClear = document.getElementById('btnClear');
  const btnInstall = document.getElementById('btnInstall');
  const btnHistory = document.getElementById('btnHistory');
  const btnSaveHistory = document.getElementById('btnSaveHistory');
  const btnSaveFromHistory = document.getElementById('btnSaveFromHistory');
  const historyBadge = document.getElementById('historyBadge');
  const historySearch = document.getElementById('historySearch');
  const historyList = document.getElementById('historyList');

  const btnPreview = document.getElementById('btnPreview');
  const btnActaDerechos = document.getElementById('btnActaDerechos');
  const btnWhatsAppMenu = document.getElementById('btnWhatsAppMenu');
  const btnPreviewWa = document.getElementById('btnPreviewWa');

  const btnSharePdfModal = document.getElementById('btnSharePdfModal');
  const btnShareImage = document.getElementById('btnShareImage');
  const btnDownloadPdf = document.getElementById('btnDownloadPdf');
  const btnSendWaText = document.getElementById('btnSendWaText');
  const btnCopyText = document.getElementById('btnCopyText');
  const btnPrintPdf = document.getElementById('btnPrintPdf');
  const btnClearSig = document.getElementById('btnClearSig');

  const sigCanvas = document.getElementById('signatureCanvas');
  const sigCtx = sigCanvas.getContext('2d');
  const sigPlaceholder = document.getElementById('sigPlaceholder');

  const shareModal = document.getElementById('shareModal');
  const historyModal = document.getElementById('historyModal');
  const previewModal = document.getElementById('previewModal');
  const previewCanvasImg = document.getElementById('previewCanvasImg');
  const previewTextContent = document.getElementById('previewTextContent');
  const printDocument = document.getElementById('printDocument');
  const toastEl = document.getElementById('toast');

  let deferredInstallPrompt = null;
  let hasSignature = false;
  let isDrawing = false;
  let saveTimer = null;
  let toastTimer = null;
  let activeRecordId = null;

  // ==================== UTILIDADES ====================
  function toUpper(str) {
    return (str || '').toString().toLocaleUpperCase('es-CL');
  }

  function cleanVal(str) {
    return toUpper(str).trim();
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function escapeHtml(text) {
    return (text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg, duration = 2700) {
    clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    toastTimer = setTimeout(() => {
      toastEl.classList.add('hidden');
    }, duration);
  }

  function updateSaveStatus(text) {
    if (!saveStatus) return;
    saveStatus.innerHTML = `<span class="dot"></span> ${escapeHtml(text)}`;
  }

  function getTipoIngreso(data) {
    const t = cleanVal(data?.tipoIngreso || tipoIngresoEl?.value || 'DETENIDO');
    return t === 'ARRESTADO' ? 'ARRESTADO' : 'DETENIDO';
  }

  function syncTipoIngresoUI() {
    const tipo = getTipoIngreso();
    if (sec2TitleEl) {
      sec2TitleEl.textContent = tipo === 'ARRESTADO'
        ? '2. Identificación del Arrestado'
        : '2. Identificación del Detenido';
    }
  }

  const CODIGO_OPTIONS = ['731', 'RETACO', 'REORPE', 'OTRO'];

  function syncCodigoDetalleUI(selectEl, detailEl, focusDetail = false) {
    if (!selectEl || !detailEl) return;
    const val = cleanVal(selectEl.value);
    const needsDetail = val === 'RETACO' || val === 'REORPE' || val === 'OTRO';
    const isRed = val === 'REORPE';

    detailEl.classList.toggle('hidden', !needsDetail);
    selectEl.classList.toggle('full-w', !needsDetail);
    selectEl.classList.toggle('is-reorpe', isRed);
    detailEl.classList.toggle('is-reorpe', isRed);

    if (needsDetail) {
      if (val === 'RETACO') detailEl.placeholder = 'DETALLE RETACO...';
      else if (val === 'REORPE') detailEl.placeholder = 'DETALLE REORPE...';
      else detailEl.placeholder = 'ESPECIFICAR OTRO...';
      if (focusDetail) detailEl.focus();
    } else {
      detailEl.value = '';
    }
  }

  function syncProntuarioUI(focusDetail = false) {
    syncCodigoDetalleUI(prontuarioPenalEl, prontuarioDetalleEl, focusDetail);
  }

  function syncAsetecUI(focusDetail = false) {
    syncCodigoDetalleUI(asetecTipoEl, asetecEl, focusDetail);
  }

  function buildCodigoDetalleText(tipoRaw, detRaw) {
    const tipo = cleanVal(tipoRaw);
    const det = cleanVal(detRaw);
    if (tipo === 'RETACO') return det ? `RETACO ${det}` : 'RETACO';
    if (tipo === 'REORPE') return det ? `REORPE ${det}` : 'REORPE';
    if (tipo === 'OTRO') return det ? det : 'OTRO';
    if (tipo === '731') return '731';
    return tipo || det;
  }

  function buildProntuarioText(d) {
    return buildCodigoDetalleText(d?.prontuarioPenal, d?.prontuarioDetalle);
  }

  function buildAsetecText(d) {
    return buildCodigoDetalleText(d?.asetecTipo, d?.asetec);
  }

  function isReorpe(val) {
    return cleanVal(val) === 'REORPE';
  }

  function formatRutValue(raw) {
    const upper = toUpper(raw);
    const trimmed = upper.trim();
    if (!trimmed) return '';

    // Si contiene letras distintas de K (ej: PASAPORTE, INDOCUMENTADO), mantener texto en mayúsculas
    if (/[A-JL-ZÑ]/.test(trimmed)) {
      return upper;
    }

    // Limpiar puntos, guiones y espacios; dejar solo dígitos y K al final
    const cleaned = trimmed.replace(/[^0-9K]/g, '');
    if (!cleaned) return '';

    // Evitar K en medio del cuerpo: solo permitir K como dígito verificador final
    const digitsOnly = cleaned.replace(/K/g, '');
    const endsWithK = cleaned.endsWith('K');
    const normalized = (endsWithK ? `${digitsOnly.slice(0, 8)}K` : digitsOnly.slice(0, 9));

    if (normalized.length <= 1) return normalized;

    const body = normalized.slice(0, -1);
    const dv = normalized.slice(-1);
    const formattedBody = body.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${formattedBody}-${dv}`;
  }

  function buildHistoryTitle(data) {
    const tipo = getTipoIngreso(data);
    const nombre = cleanVal(data?.nombresApellidos) || 'SIN NOMBRE';
    const ci = formatRutValue(data?.cedulaIdentidad) || 'SIN CÉDULA';
    return `GUÍA DE ${tipo} - ${nombre} - ${ci}`;
  }

  // ==================== MAYÚSCULAS ESTRICTAS ====================
  function enforceUppercaseOnElement(el) {
    if (!el || el.tagName === 'SELECT') return;
    const isRut = el.id === 'cedulaIdentidad';
    const nextVal = isRut ? formatRutValue(el.value) : toUpper(el.value);
    if (el.value !== nextVal) {
      let start = null;
      let end = null;
      try {
        start = el.selectionStart;
        end = el.selectionEnd;
      } catch (_) {}
      el.value = nextVal;
      if (!isRut && start !== null && end !== null) {
        try {
          el.setSelectionRange(start, end);
        } catch (_) {}
      }
    }
  }

  function bindUppercaseAndSave() {
    FIELD_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;

      el.addEventListener('input', (e) => {
        if (!e.isComposing) {
          enforceUppercaseOnElement(el);
        }
        handleFieldSideEffects(id, el);
        scheduleSave();
      });

      el.addEventListener('compositionend', () => {
        enforceUppercaseOnElement(el);
        scheduleSave();
      });

      el.addEventListener('change', () => {
        enforceUppercaseOnElement(el);
        handleFieldSideEffects(id, el);
        saveFormToStorage();
      });

      el.addEventListener('blur', () => {
        enforceUppercaseOnElement(el);
        saveFormToStorage();
      });
    });

    // También forzar mayúsculas en el buscador del historial
    historySearch.addEventListener('input', (e) => {
      if (!e.isComposing) enforceUppercaseOnElement(historySearch);
      renderHistoryList();
    });
  }

  function handleFieldSideEffects(id, el) {
    if (id === 'tipoIngreso') {
      syncTipoIngresoUI();
    } else if (id === 'prontuarioPenal') {
      syncProntuarioUI(true);
    } else if (id === 'asetecTipo') {
      syncAsetecUI(true);
    } else if (id === 'horaHH' && el.value.length === 2) {
      document.getElementById('horaMM')?.focus();
    } else if (id === 'nacDia' && el.value.length === 2) {
      document.getElementById('nacMes')?.focus();
    } else if (id === 'nacMes' && el.value.length === 2) {
      document.getElementById('nacAnio')?.focus();
    }

    if (id === 'nacDia' || id === 'nacMes' || id === 'nacAnio') {
      autoCalculateAge();
    }
  }

  function autoCalculateAge() {
    const d = parseInt(document.getElementById('nacDia').value, 10);
    const m = parseInt(document.getElementById('nacMes').value, 10);
    const y = parseInt(document.getElementById('nacAnio').value, 10);

    if (!d || !m || !y || y < 1900 || y > new Date().getFullYear() || m < 1 || m > 12 || d < 1 || d > 31) {
      return;
    }

    const birth = new Date(y, m - 1, d);
    if (birth.getFullYear() !== y || birth.getMonth() !== m - 1 || birth.getDate() !== d) {
      return;
    }

    const today = new Date();
    let age = today.getFullYear() - y;
    const monthDiff = today.getMonth() - (m - 1);
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < d)) {
      age--;
    }

    if (age >= 0 && age <= 125) {
      document.getElementById('edad').value = String(age);
    }
  }

  // ==================== FECHA Y HORA ACTUAL ====================
  function setCurrentDateTime(force = true) {
    const now = new Date();
    const diaEl = document.getElementById('fechaDia');
    const mesEl = document.getElementById('fechaMes');
    const anioEl = document.getElementById('fechaAnio');
    const hhEl = document.getElementById('horaHH');
    const mmEl = document.getElementById('horaMM');

    if (force || !diaEl.value) diaEl.value = pad2(now.getDate());
    if (force || !mesEl.value) mesEl.value = MONTHS_ES[now.getMonth()];
    if (force || !anioEl.value) anioEl.value = String(now.getFullYear());
    if (force || !hhEl.value) hhEl.value = pad2(now.getHours());
    if (force || !mmEl.value) mmEl.value = pad2(now.getMinutes());

    saveFormToStorage();
  }

  // ==================== ALMACENAMIENTO BORRADOR ACTUAL ====================
  function getFormData() {
    const data = {};
    FIELD_IDS.forEach((id) => {
      const el = document.getElementById(id);
      data[id] = el ? cleanVal(el.value) : '';
    });
    data.tipoIngreso = getTipoIngreso(data);
    data.cedulaIdentidad = formatRutValue(data.cedulaIdentidad);
    return data;
  }

  function applyFormData(data) {
    const normalized = { ...(data || {}) };

    // Compatibilidad con guías antiguas que tenían texto libre en prontuarioPenal o asetec
    const oldPront = cleanVal(normalized.prontuarioPenal);
    if (oldPront && !CODIGO_OPTIONS.includes(oldPront)) {
      normalized.prontuarioPenal = 'OTRO';
      normalized.prontuarioDetalle = oldPront;
    }
    const oldAsetecTipo = cleanVal(normalized.asetecTipo);
    const oldAsetec = cleanVal(normalized.asetec);
    if (!oldAsetecTipo && oldAsetec) {
      normalized.asetecTipo = 'OTRO';
    }

    FIELD_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        if (id === 'tipoIngreso') {
          el.value = getTipoIngreso(normalized);
        } else {
          el.value = typeof normalized[id] === 'string' ? toUpper(normalized[id]) : '';
        }
      }
    });
    syncTipoIngresoUI();
    syncProntuarioUI(false);
    syncAsetecUI(false);
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveFormToStorage, 250);
  }

  // ==================== PUENTE CON ACTA VIRTUAL (acta-derechos-arrestado) ====================
  function buildActaPayload(d) {
    const tipo = getTipoIngreso(d); // "DETENIDO" o "ARRESTADO"
    const mesIdx = MONTHS_ES.indexOf(cleanVal(d?.fechaMes));
    const mesNum = mesIdx >= 0 ? pad2(mesIdx + 1) : '';
    const dia = d?.fechaDia ? pad2(d.fechaDia) : '';
    const anio = cleanVal(d?.fechaAnio);
    const fecha = (anio && mesNum && dia) ? `${anio}-${mesNum}-${dia}` : '';
    const hora = (d?.horaHH || d?.horaMM) ? `${pad2(d.horaHH || 0)}:${pad2(d.horaMM || 0)}` : '';
    const domicilioCompleto = [cleanVal(d?.domicilio), cleanVal(d?.comuna)].filter(Boolean).join(', ');

    // Solo antecedentes del detenido/arrestado (jamás toca Funcionario ni Testigo)
    return {
      calidad: tipo,
      fecha,
      dia,
      mes: cleanVal(d?.fechaMes),
      anio,
      hora,
      nombre: cleanVal(d?.nombresApellidos),
      nacionalidad: cleanVal(d?.nacionalidad),
      run: formatRutValue(d?.cedulaIdentidad),
      domicilio: domicilioCompleto,
      telefono: cleanVal(d?.fono)
    };
  }

  function publishToActaBridge(d) {
    if (!d || typeof d !== 'object') return;
    const payload = buildActaPayload(d);
    try {
      localStorage.setItem(ACTA_BRIDGE_STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {}
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const bc = new BroadcastChannel(ACTA_BRIDGE_CHANNEL);
        bc.postMessage({ type: 'CARGAR_DATOS_DETENIDO', payload });
        bc.close();
      } catch (_) {}
    }
  }

  function syncHistoryToActaBridge(list) {
    try {
      const mapped = (Array.isArray(list) ? list : []).map((item) => ({
        id: item.id,
        savedAt: item.updatedAt || item.savedAt,
        ...buildActaPayload(item.data || {})
      }));
      localStorage.setItem(ACTA_BRIDGE_HISTORY_KEY, JSON.stringify(mapped));
    } catch (_) {}
  }

  // ==================== ACTA VIRTUAL INTEGRADA (SOLO HOJA OFICIAL) ====================
  const actaOverlay = document.getElementById('actaOverlay');
  const actaPageScaler = document.getElementById('actaPageScaler');
  const actaWordPage = document.getElementById('actaWordPage');
  const btnActaClose = document.getElementById('btnActaClose');
  const btnActaSendPdf = document.getElementById('btnActaSendPdf');
  const btnActaDownloadPdf = document.getElementById('btnActaDownloadPdf');
  const btnActaPrint = document.getElementById('btnActaPrint');

  const actaEl = {
    anexo: document.getElementById('actaAnexo'),
    tipoTitulo: document.getElementById('actaTipoTitulo'),
    tipoDatos: document.getElementById('actaTipoDatos'),
    dia: document.getElementById('actaDia'),
    mes: document.getElementById('actaMes'),
    anio: document.getElementById('actaAnio'),
    hora: document.getElementById('actaHora'),
    min: document.getElementById('actaMin'),
    consularSi: document.getElementById('actaConsularSi'),
    consularNo: document.getElementById('actaConsularNo'),
    tapSi: document.getElementById('actaTapSi'),
    tapNo: document.getElementById('actaTapNo'),
    nombre: document.getElementById('actaNombre'),
    nacionalidad: document.getElementById('actaNacionalidad'),
    run: document.getElementById('actaRun'),
    domicilio: document.getElementById('actaDomicilio'),
    telefono: document.getElementById('actaTelefono'),
    funcGrado: document.getElementById('actaFuncGrado'),
    funcNombre: document.getElementById('actaFuncNombre'),
    testGrado: document.getElementById('actaTestGrado'),
    testNombre: document.getElementById('actaTestNombre'),
    sigArrestado: document.getElementById('actaSigArrestado'),
    sigFuncionario: document.getElementById('actaSigFuncionario'),
    sigTestigo: document.getElementById('actaSigTestigo')
  };

  const actaSigModal = document.getElementById('actaSigModal');
  const actaSigModalTitle = document.getElementById('actaSigModalTitle');
  const actaSigCanvas = document.getElementById('actaSigCanvas');
  const actaSigCtx = actaSigCanvas ? actaSigCanvas.getContext('2d') : null;
  const btnActaSigClear = document.getElementById('btnActaSigClear');
  const btnActaSigRemove = document.getElementById('btnActaSigRemove');
  const btnActaSigApply = document.getElementById('btnActaSigApply');

  const actaState = {
    consular: '', // '', 'si', 'no'
    calidad: 'DETENIDO',
    signatures: { arrestado: '', funcionario: '', testigo: '' },
    activeSigTarget: null,
    hasStroke: false,
    isDrawing: false
  };

  const ACTA_RIGHTS_TEXT = [
    'Nadie puede ser privado de su libertad física, salvo por las causas y en las condiciones fijadas de antemano por las Constituciones Políticas de los Estados Partes o por las leyes dictadas conforme a ellas.',
    'Nadie puede ser sometido a detención o encarcelamiento arbitrarios.',
    'Toda persona detenida o retenida debe ser informada de las razones de su detención y notificada, sin demora, del cargo o cargos formulados contra ella.',
    'Toda persona detenida o retenida debe ser llevada, sin demora, ante un juez u otro funcionario autorizado por la ley para ejercer funciones judiciales y tendrá derecho a ser juzgada dentro de un plazo razonable o a ser puesta en libertad, sin perjuicio de que continúe el proceso. Su libertad podrá estar condicionada a garantías que aseguren su comparencia en el juicio.',
    'Toda persona privada de libertad tiene derecho a recurrir ante un juez o tribunal competente, a fin de que éste decida, sin demora, sobre la legalidad de su arresto o detención y ordene su libertad si el arresto o la detención fueran ilegales. En los Estados Partes cuyas leyes prevén que toda persona que se viera amenazada de ser privada de su libertad tiene derecho a recurrir a un juez o tribunal competente a fin de que éste decida sobre la legalidad de tal amenaza, dicho recurso no puede ser restringido ni abolido. Los recursos podrán interponerse por sí o por otra persona.',
    'Nadie será detenido por deudas. Este principio no limita los mandatos de autoridad judicial competente dictados por incumplimiento de deberes alimentarios u otras materias.',
    'Toda persona que haya sido ilegalmente detenida o presa, tendrá el derecho efectivo a obtener reparación.'
  ];

  function addMinutesToTime(hhRaw, mmRaw, addMin = 10) {
    let h = parseInt(hhRaw, 10);
    let m = parseInt(mmRaw, 10);
    if (isNaN(h) || isNaN(m)) {
      const now = new Date(Date.now() + addMin * 60000);
      return { hh: pad2(now.getHours()), mm: pad2(now.getMinutes()) };
    }
    const total = (h * 60 + m + addMin) % (24 * 60);
    return { hh: pad2(Math.floor(total / 60)), mm: pad2(total % 60) };
  }

  function renderActaConsular() {
    if (!actaEl.consularSi || !actaEl.consularNo) return;
    actaEl.consularSi.classList.toggle('filled', actaState.consular === 'si');
    actaEl.consularNo.classList.toggle('filled', actaState.consular === 'no');
  }

  function renderActaSignatures() {
    [
      ['arrestado', actaEl.sigArrestado],
      ['funcionario', actaEl.sigFuncionario],
      ['testigo', actaEl.sigTestigo]
    ].forEach(([key, imgEl]) => {
      if (!imgEl) return;
      const box = imgEl.closest('.acta-sig-box');
      const dataUrl = actaState.signatures[key];
      if (dataUrl) {
        imgEl.src = dataUrl;
        imgEl.hidden = false;
        if (box) box.classList.add('has-sig');
      } else {
        imgEl.removeAttribute('src');
        imgEl.hidden = true;
        if (box) box.classList.remove('has-sig');
      }
    });
  }

  function fitActaPageToScreen() {
    if (!actaOverlay || actaOverlay.classList.contains('hidden') || !actaWordPage || !actaPageScaler) return;
    const area = actaOverlay.querySelector('.acta-scroll-area');
    if (!area) return;
    actaPageScaler.style.transform = '';
    actaPageScaler.style.height = '';
    const pageW = actaWordPage.offsetWidth || 816;
    const pageH = actaWordPage.offsetHeight || 1247;
    const availW = Math.max(280, area.clientWidth - 20);
    const scale = Math.min(1, availW / pageW);
    if (scale < 0.995) {
      actaPageScaler.style.transform = `scale(${scale.toFixed(4)})`;
      actaPageScaler.style.height = `${Math.ceil(pageH * scale)}px`;
    }
  }

  function populateActaFromGuia(d) {
    const tipo = getTipoIngreso(d);
    actaState.calidad = tipo;
    if (actaEl.tipoTitulo) actaEl.tipoTitulo.textContent = tipo;
    if (actaEl.tipoDatos) actaEl.tipoDatos.textContent = tipo;

    const now = new Date();
    const dia = d.fechaDia ? pad2(d.fechaDia) : pad2(now.getDate());
    const mesRaw = cleanVal(d.fechaMes) || MONTHS_ES[now.getMonth()];
    const mesCap = mesRaw.charAt(0).toLocaleUpperCase('es-CL') + mesRaw.slice(1).toLocaleLowerCase('es-CL');
    const anio = cleanVal(d.fechaAnio) || String(now.getFullYear());
    const plus10 = addMinutesToTime(d.horaHH, d.horaMM, 10);

    if (actaEl.dia) actaEl.dia.textContent = dia;
    if (actaEl.mes) actaEl.mes.textContent = mesCap;
    if (actaEl.anio) actaEl.anio.textContent = anio;
    if (actaEl.hora) actaEl.hora.textContent = plus10.hh;
    if (actaEl.min) actaEl.min.textContent = plus10.mm;

    const domicilioCompleto = [cleanVal(d.domicilio), cleanVal(d.comuna)].filter(Boolean).join(', ');
    if (actaEl.nombre) actaEl.nombre.textContent = cleanVal(d.nombresApellidos);
    if (actaEl.nacionalidad) actaEl.nacionalidad.textContent = cleanVal(d.nacionalidad);
    if (actaEl.run) actaEl.run.textContent = formatRutValue(d.cedulaIdentidad);
    if (actaEl.domicilio) actaEl.domicilio.textContent = domicilioCompleto;
    if (actaEl.telefono) actaEl.telefono.textContent = cleanVal(d.fono);

    // Jamás tocar Funcionario ni Testigo (se llenan directo en la hoja)
    renderActaConsular();
    renderActaSignatures();
  }

  function openActaDerechos(customData = null, { skipAutoHistory = false } = {}) {
    const data = customData || getFormData();
    if (!skipAutoHistory && hasMeaningfulData(data)) {
      saveCurrentToHistory({ silent: true });
    }
    publishToActaBridge(data);
    populateActaFromGuia(data);

    closeModal(historyModal);
    closeModal(shareModal);
    closeModal(previewModal);

    actaOverlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(fitActaPageToScreen);
  }

  function closeActaDerechos() {
    actaOverlay.classList.add('hidden');
    document.body.style.overflow = '';
  }

  function trimCanvasWhitespace(sourceCanvas) {
    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    const pixels = sourceCanvas.getContext('2d').getImageData(0, 0, w, h).data;
    let minX = w, minY = h, maxX = 0, maxY = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (pixels[(y * w + x) * 4 + 3] > 10) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX <= minX || maxY <= minY) return sourceCanvas.toDataURL('image/png');
    const pad = 8;
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const sw = Math.min(w - sx, maxX - minX + pad * 2);
    const sh = Math.min(h - sy, maxY - minY + pad * 2);
    const out = document.createElement('canvas');
    out.width = sw;
    out.height = sh;
    out.getContext('2d').drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
    return out.toDataURL('image/png');
  }

  function initActaInteractions() {
    if (!actaOverlay) return;

    // Botones barra superior
    btnActaClose?.addEventListener('click', closeActaDerechos);
    btnActaPrint?.addEventListener('click', printActaOficio);
    btnActaDownloadPdf?.addEventListener('click', downloadActaPdf);
    btnActaSendPdf?.addEventListener('click', shareActaPdf);

    // Consular Sí / No tocable directo en la hoja
    function toggleConsular(val) {
      actaState.consular = actaState.consular === val ? '' : val;
      renderActaConsular();
    }
    actaEl.tapSi?.addEventListener('click', () => toggleConsular('si'));
    actaEl.tapNo?.addEventListener('click', () => toggleConsular('no'));

    // Campos editables inline en mayúsculas (Anexo, Funcionario, Testigo)
    [actaEl.anexo, actaEl.funcGrado, actaEl.funcNombre, actaEl.testGrado, actaEl.testNombre].forEach((el) => {
      if (!el) return;
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          el.blur();
        }
      });
      el.addEventListener('blur', () => {
        el.textContent = cleanVal(el.textContent);
      });
    });

    // Hora y minutos editables inline
    [actaEl.hora, actaEl.min].forEach((el) => {
      if (!el) return;
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          el.blur();
        }
      });
      el.addEventListener('blur', () => {
        const digits = (el.textContent || '').replace(/\D/g, '').slice(0, 2);
        if (!digits) {
          el.textContent = '';
          return;
        }
        const max = el === actaEl.hora ? 23 : 59;
        el.textContent = pad2(Math.min(max, parseInt(digits, 10) || 0));
      });
    });

    // Modal de firma para las 3 firmas del Acta
    if (actaSigCanvas && actaSigCtx) {
      actaSigCtx.lineCap = 'round';
      actaSigCtx.lineJoin = 'round';
      actaSigCtx.strokeStyle = '#0b1f3a';
      actaSigCtx.lineWidth = 3.2;

      function getPos(e) {
        const rect = actaSigCanvas.getBoundingClientRect();
        return {
          x: (e.clientX - rect.left) * (actaSigCanvas.width / rect.width),
          y: (e.clientY - rect.top) * (actaSigCanvas.height / rect.height)
        };
      }

      actaSigCanvas.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        actaSigCanvas.setPointerCapture(e.pointerId);
        actaState.isDrawing = true;
        actaState.hasStroke = true;
        const pos = getPos(e);
        actaSigCtx.beginPath();
        actaSigCtx.moveTo(pos.x, pos.y);
        actaSigCtx.lineTo(pos.x + 0.1, pos.y + 0.1);
        actaSigCtx.stroke();
      });

      actaSigCanvas.addEventListener('pointermove', (e) => {
        if (!actaState.isDrawing) return;
        e.preventDefault();
        const pos = getPos(e);
        actaSigCtx.lineTo(pos.x, pos.y);
        actaSigCtx.stroke();
      });

      function endActaStroke() {
        if (!actaState.isDrawing) return;
        actaState.isDrawing = false;
        actaSigCtx.closePath();
      }
      actaSigCanvas.addEventListener('pointerup', endActaStroke);
      actaSigCanvas.addEventListener('pointercancel', endActaStroke);

      document.querySelectorAll('[data-acta-sign]').forEach((box) => {
        box.addEventListener('click', () => {
          const target = box.getAttribute('data-acta-sign');
          actaState.activeSigTarget = target;
          actaState.hasStroke = false;
          actaSigCtx.clearRect(0, 0, actaSigCanvas.width, actaSigCanvas.height);

          const titles = {
            arrestado: `Firma del ${actaState.calidad === 'DETENIDO' ? 'Detenido' : 'Arrestado'}`,
            funcionario: 'Firma del Funcionario',
            testigo: 'Firma del Testigo'
          };
          actaSigModalTitle.textContent = titles[target] || 'Firma Digital';
          btnActaSigRemove.classList.toggle('hidden', !actaState.signatures[target]);
          openModal(actaSigModal);
        });
      });

      btnActaSigClear?.addEventListener('click', () => {
        actaSigCtx.clearRect(0, 0, actaSigCanvas.width, actaSigCanvas.height);
        actaState.hasStroke = false;
      });

      btnActaSigRemove?.addEventListener('click', () => {
        if (!actaState.activeSigTarget) return;
        actaState.signatures[actaState.activeSigTarget] = '';
        renderActaSignatures();
        closeModal(actaSigModal);
        showToast('Firma eliminada');
      });

      btnActaSigApply?.addEventListener('click', () => {
        if (!actaState.activeSigTarget) return;
        if (!actaState.hasStroke) {
          showToast('Dibuja una firma antes de aplicar');
          return;
        }
        actaState.signatures[actaState.activeSigTarget] = trimCanvasWhitespace(actaSigCanvas);
        renderActaSignatures();
        closeModal(actaSigModal);
        showToast('Firma aplicada al Acta');
      });
    }

    window.addEventListener('resize', fitActaPageToScreen);
    window.addEventListener('afterprint', () => {
      document.body.classList.remove('printing-acta');
      fitActaPageToScreen();
    });
  }

  function getActaSnapshot() {
    return {
      calidad: actaState.calidad,
      anexo: cleanVal(actaEl.anexo?.textContent),
      dia: (actaEl.dia?.textContent || '').trim(),
      mes: (actaEl.mes?.textContent || '').trim(),
      anio: (actaEl.anio?.textContent || '').trim() || String(new Date().getFullYear()),
      hora: (actaEl.hora?.textContent || '').trim(),
      min: (actaEl.min?.textContent || '').trim(),
      consular: actaState.consular,
      nombre: cleanVal(actaEl.nombre?.textContent),
      nacionalidad: cleanVal(actaEl.nacionalidad?.textContent),
      run: cleanVal(actaEl.run?.textContent),
      domicilio: cleanVal(actaEl.domicilio?.textContent),
      telefono: cleanVal(actaEl.telefono?.textContent),
      funcGrado: cleanVal(actaEl.funcGrado?.textContent),
      funcNombre: cleanVal(actaEl.funcNombre?.textContent),
      testGrado: cleanVal(actaEl.testGrado?.textContent),
      testNombre: cleanVal(actaEl.testNombre?.textContent),
      signatures: { ...actaState.signatures }
    };
  }

  function buildActaPdfFilename(snap) {
    const tipo = snap.calidad === 'DETENIDO' ? 'DETENIDO' : 'ARRESTADO';
    const nombre = (snap.nombre || 'SIN_NOMBRE')
      .replace(/[^A-Z0-9Ñ]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 36);
    const anexoPart = snap.anexo ? `_ANEXO_${snap.anexo.replace(/[^A-Z0-9Ñ]+/g, '_')}` : '';
    return `ACTA_DERECHOS_${tipo}_${nombre}${anexoPart}.pdf`;
  }

  function printActaOficio() {
    document.body.classList.add('printing-acta');
    setTimeout(() => window.print(), 80);
  }

  async function buildActaVectorPdfBlob(snap) {
    // Hoja Oficio Chileno: 216 x 330 mm (612 x 936 pt), margen izquierdo amplio 36mm (102 pt), derecho 15mm (42.5 pt)
    const pageW = 612;
    const pageH = 936;
    const marginL = 102;
    const marginR = 42.5;
    const contentW = pageW - marginL - marginR; // 467.5 pt
    const fs = 9.6;
    const lineH = 12.6;

    const mCanvas = document.createElement('canvas');
    const mCtx = mCanvas.getContext('2d');
    function measurePt(text, size, bold = false) {
      mCtx.font = `${bold ? 'bold ' : ''}${size}px Arial, Helvetica, sans-serif`;
      return mCtx.measureText(text || '').width;
    }

    function wrapPt(text, maxW, size, bold = false) {
      const clean = sanitizeWinAnsi(text);
      if (!clean) return [''];
      const words = clean.split(/\s+/).filter(Boolean);
      const out = [];
      let cur = words[0] || '';
      for (let i = 1; i < words.length; i++) {
        const cand = `${cur} ${words[i]}`;
        if (measurePt(cand, size, bold) <= maxW) cur = cand;
        else {
          out.push(cur);
          cur = words[i];
        }
      }
      if (cur) out.push(cur);
      return out;
    }

    const ops = [];
    let y = 48;

    // 1. Encabezado izquierdo + Anexo Nº derecho
    const instTxt = 'POLICÍA DE INVESTIGACIONES DE CHILE';
    const unitTxt = 'Brigada de Investigación Criminal San Javier';
    const instW = measurePt(instTxt, 9.8, true);
    const unitW = measurePt(unitTxt, 9.1, false);
    ops.push({ type: 'text', x: marginL, y, size: 9.8, bold: true, text: instTxt });
    ops.push({ type: 'text', x: marginL + (instW - unitW) / 2, y: y + 12.5, size: 9.1, bold: false, text: unitTxt });

    const anexoRightEnd = pageW - marginR;
    const anexoLineW = 54;
    const anexoLbl = 'Anexo Nº ';
    const anexoLblW = measurePt(anexoLbl, 9.8, false);
    const slashW = measurePt('/', 9.8, false);
    const anexoStartX = anexoRightEnd - slashW - anexoLineW - anexoLblW;
    const anexoY = y + 12.5;
    ops.push({ type: 'text', x: anexoStartX, y: anexoY, size: 9.8, bold: false, text: anexoLbl });
    const aLineX1 = anexoStartX + anexoLblW;
    const aLineX2 = aLineX1 + anexoLineW;
    ops.push({ type: 'line', x1: aLineX1, y1: anexoY + 2, x2: aLineX2, y2: anexoY + 2, lw: 0.75 });
    if (snap.anexo) {
      const aw = measurePt(snap.anexo, 9.8, true);
      ops.push({ type: 'text', x: aLineX1 + Math.max(2, (anexoLineW - aw) / 2), y: anexoY, size: 9.8, bold: true, text: snap.anexo });
    }
    ops.push({ type: 'text', x: aLineX2 + 1, y: anexoY, size: 9.8, bold: false, text: '/' });

    y += 34;

    // 2. Título centrado y subrayado
    const title = `ACTA DE INFORMACIÓN DERECHOS DEL ${snap.calidad}`;
    const titleW = measurePt(title, 11, true);
    const titleX = marginL + (contentW - titleW) / 2;
    ops.push({ type: 'text', x: titleX, y, size: 11, bold: true, text: title });
    ops.push({ type: 'line', x1: titleX, y1: y + 2.2, x2: titleX + titleW, y2: y + 2.2, lw: 1 });
    y += 20;

    // 3. Párrafo introductorio
    const intro =
      `En San Javier a ${snap.dia || '___'} días del mes de ${snap.mes || '__________'} del año ${snap.anio || '2026'}, ` +
      `siendo las ${snap.hora || '__'}:${snap.min || '__'} horas, el funcionario que suscribe, declara que se ha dado a ` +
      `conocer a la persona individualizada más adelante, el motivo de su arresto y los derechos contemplados en el ` +
      `artículo 7° del Decreto N° 873 de 05.ENE.991, que aprueba Convención Americana sobre Derechos Humanos, denominada ` +
      `"Pacto de San José de Costa Rica" y artículo 9° del Decreto N° 778 de 29.ABR.989, que promulga el Pacto ` +
      `Internacional de Derechos Civiles y Políticos, esto es:`;
    wrapPt(intro, contentW, fs, false).forEach((ln) => {
      ops.push({ type: 'text', x: marginL, y, size: fs, bold: false, text: ln });
      y += lineH;
    });
    y += 6;

    // 4. Derechos 1 a 7 con sangría francesa
    const numColW = 16;
    ACTA_RIGHTS_TEXT.forEach((art, idx) => {
      ops.push({ type: 'text', x: marginL, y, size: fs, bold: false, text: `${idx + 1}.` });
      wrapPt(art, contentW - numColW, fs, false).forEach((ln) => {
        ops.push({ type: 'text', x: marginL + numColW, y, size: fs, bold: false, text: ln });
        y += lineH - 0.3;
      });
      y += 4;
    });

    // 5. Recuadro Sólo Arrestados Extranjeros
    y += 3;
    const boxTop = y;
    const boxPadX = 12;
    const foreignTxt =
      'SÓLO ARRESTADOS EXTRANJEROS: El derecho que le asiste en orden a decidir que su situación sea comunicada al ' +
      'representante Consular de su país y sobre su voluntad de entrevistarse con el mismo. (Artículo 36 Nº1 y 2 de la Convención de Viena).';
    const foreignLines = wrapPt(foreignTxt, contentW - boxPadX * 2, fs, false);
    let fy = boxTop + 15;
    foreignLines.forEach((ln) => {
      ops.push({ type: 'text', x: marginL + boxPadX, y: fy, size: fs, bold: false, text: ln });
      fy += lineH;
    });

    const optY = fy + 8;
    const siX = marginL + contentW * 0.34;
    const noX = marginL + contentW * 0.60;
    ops.push({ type: 'text', x: siX, y: optY, size: fs, bold: false, text: 'Sí' });
    ops.push({ type: 'oval', cx: siX + 26, cy: optY - 3, rx: 8.5, ry: 5.8, filled: snap.consular === 'si' });
    ops.push({ type: 'text', x: noX, y: optY, size: fs, bold: false, text: 'No' });
    ops.push({ type: 'oval', cx: noX + 28, cy: optY - 3, rx: 8.5, ry: 5.8, filled: snap.consular === 'no' });

    const boxBottom = optY + 11;
    ops.push({ type: 'rect', x: marginL, yTop: boxTop, w: contentW, h: boxBottom - boxTop, lw: 0.9 });
    y = boxBottom + 18;

    // Preparar las 3 firmas JPEG (si existen)
    const sigImages = {};
    const sigKeys = ['arrestado', 'funcionario', 'testigo'];
    let nextImgId = 7;
    for (const k of sigKeys) {
      if (snap.signatures[k]) {
        const jpeg = await buildSignatureJpegBytes(snap.signatures[k]);
        if (jpeg) {
          sigImages[k] = { ...jpeg, objId: nextImgId++, name: `/Im${k}` };
        }
      }
    }

    function drawUnderlineField(label, value, widthFactor = 1) {
      ops.push({ type: 'text', x: marginL, y, size: fs, bold: false, text: label });
      const lw = measurePt(label, fs, false) + 5;
      const lineStart = marginL + lw;
      const maxLineEnd = marginL + contentW;
      const lineEnd = widthFactor < 1 ? Math.min(maxLineEnd, lineStart + contentW * widthFactor) : maxLineEnd;
      ops.push({ type: 'line', x1: lineStart, y1: y + 2.2, x2: lineEnd, y2: y + 2.2, lw: 0.75 });
      if (value) {
        ops.push({ type: 'text', x: lineStart + 3, y, size: fs, bold: true, text: value });
      }
      y += 16.5;
    }

    function drawSignatureBlock(sigKey) {
      y += 22;
      const sigLineW = 130;
      const sigLbl = 'Firma';
      const sigLblW = measurePt(sigLbl, fs, false) + 5;
      const lineEnd = pageW - marginR;
      const lineStart = lineEnd - sigLineW;
      ops.push({ type: 'text', x: lineStart - sigLblW, y, size: fs, bold: false, text: sigLbl });
      ops.push({ type: 'line', x1: lineStart, y1: y + 2, x2: lineEnd, y2: y + 2, lw: 0.75 });

      const sigData = sigImages[sigKey];
      if (sigData) {
        const maxW = 118;
        const maxH = 34;
        const ratio = Math.min(maxW / sigData.width, maxH / sigData.height);
        const drawW = Number((sigData.width * ratio).toFixed(2));
        const drawH = Number((sigData.height * ratio).toFixed(2));
        const drawX = Number((lineStart + (sigLineW - drawW) / 2).toFixed(2));
        const drawPdfY = Number((pageH - (y + 1)).toFixed(2));
        ops.push({ type: 'image', name: sigData.name, x: drawX, yPdf: drawPdfY, w: drawW, h: drawH });
      }
      y += 16;
    }

    // 6. DATOS DEL DETENIDO / ARRESTADO
    ops.push({ type: 'text', x: marginL, y, size: 9.8, bold: true, text: `DATOS DEL ${snap.calidad}` });
    y += 15;
    drawUnderlineField('Nombre y Apellidos:', snap.nombre, 1);
    drawUnderlineField('Nacionalidad:', snap.nacionalidad, 0.56);
    drawUnderlineField('Run/Pasaporte:', snap.run, 0.56);
    drawUnderlineField('Domicilio:', snap.domicilio, 1);
    drawUnderlineField('Teléfono:', snap.telefono, 0.42);
    drawSignatureBlock('arrestado');

    // 7. FUNCIONARIO QUE REALIZÓ LA DILIGENCIA
    ops.push({ type: 'text', x: marginL, y, size: 9.8, bold: true, text: 'FUNCIONARIO QUE REALIZÓ LA DILIGENCIA:' });
    y += 15;
    drawUnderlineField('Grado:', snap.funcGrado, 0.54);
    drawUnderlineField('Nombre y apellidos:', snap.funcNombre, 1);
    drawSignatureBlock('funcionario');

    // 8. TESTIGO (S) DE LA DILIGENCIA
    ops.push({ type: 'text', x: marginL, y, size: 9.8, bold: true, text: 'TESTIGO (S) DE LA DILIGENCIA' });
    y += 15;
    drawUnderlineField('Grado:', snap.testGrado, 0.54);
    drawUnderlineField('Nombre y apellidos:', snap.testNombre, 1);
    drawSignatureBlock('testigo');

    // Construir stream de contenido PDF
    const asciiEnc = new TextEncoder();
    const streamChunks = [];
    function pushStreamStr(s) { streamChunks.push(asciiEnc.encode(s)); }
    pushStreamStr('0 0 0 rg 0 0 0 RG\n');

    ops.forEach((op) => {
      if (op.type === 'image') {
        pushStreamStr(`q\n${op.w} 0 0 ${op.h} ${op.x} ${op.yPdf} cm\n${op.name} Do\nQ\n`);
      } else if (op.type === 'line') {
        const py1 = (pageH - op.y1).toFixed(2);
        const py2 = (pageH - op.y2).toFixed(2);
        pushStreamStr(`${op.lw} w ${op.x1.toFixed(2)} ${py1} m ${op.x2.toFixed(2)} ${py2} l S\n`);
      } else if (op.type === 'rect') {
        const pyBottom = (pageH - (op.yTop + op.h)).toFixed(2);
        pushStreamStr(`${op.lw} w ${op.x.toFixed(2)} ${pyBottom} ${op.w.toFixed(2)} ${op.h.toFixed(2)} re S\n`);
      } else if (op.type === 'oval') {
        const cx = op.cx;
        const cy = pageH - op.cy;
        const rx = op.rx;
        const ry = op.ry;
        const k = 0.5522847498;
        const ox = rx * k;
        const oy = ry * k;
        pushStreamStr(
          `0.9 w ${(cx + rx).toFixed(2)} ${cy.toFixed(2)} m ` +
          `${(cx + rx).toFixed(2)} ${(cy + oy).toFixed(2)} ${(cx + ox).toFixed(2)} ${(cy + ry).toFixed(2)} ${cx.toFixed(2)} ${(cy + ry).toFixed(2)} c ` +
          `${(cx - ox).toFixed(2)} ${(cy + ry).toFixed(2)} ${(cx - rx).toFixed(2)} ${(cy + oy).toFixed(2)} ${(cx - rx).toFixed(2)} ${cy.toFixed(2)} c ` +
          `${(cx - rx).toFixed(2)} ${(cy - oy).toFixed(2)} ${(cx - ox).toFixed(2)} ${(cy - ry).toFixed(2)} ${cx.toFixed(2)} ${(cy - ry).toFixed(2)} c ` +
          `${(cx + ox).toFixed(2)} ${(cy - ry).toFixed(2)} ${(cx + rx).toFixed(2)} ${(cy - oy).toFixed(2)} ${(cx + rx).toFixed(2)} ${cy.toFixed(2)} c ` +
          `${op.filled ? 'B' : 'S'}\n`
        );
      } else if (op.type === 'text') {
        const py = (pageH - op.y).toFixed(2);
        const fontRef = op.bold ? '/F2' : '/F1';
        pushStreamStr(`BT ${fontRef} ${op.size} Tf 1 0 0 1 ${op.x.toFixed(2)} ${py} Tm `);
        streamChunks.push(encodeWinAnsiPdfLiteral(op.text));
        pushStreamStr(' Tj ET\n');
      }
    });

    let streamLen = 0;
    streamChunks.forEach((c) => { streamLen += c.length; });
    const contentBytes = new Uint8Array(streamLen);
    let pos = 0;
    streamChunks.forEach((c) => { contentBytes.set(c, pos); pos += c.length; });

    // Ensamblar PDF 1.4
    const pdfChunks = [];
    let byteOffset = 0;
    function pushBytes(u8) { pdfChunks.push(u8); byteOffset += u8.length; }
    function pushStr(s) { pushBytes(asciiEnc.encode(s)); }

    const imgEntries = Object.values(sigImages);
    const totalObjs = 6 + imgEntries.length;
    const offsets = [0];

    pushStr('%PDF-1.4\n');
    pushBytes(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));

    offsets[1] = byteOffset;
    pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    offsets[2] = byteOffset;
    pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

    const xobjStr = imgEntries.length
      ? ` /XObject << ${imgEntries.map((im) => `${im.name} ${im.objId} 0 R`).join(' ')} >>`
      : '';
    offsets[3] = byteOffset;
    pushStr(
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] ` +
      `/Resources << /Font << /F1 4 0 R /F2 5 0 R >>${xobjStr} >> /Contents 6 0 R >>\nendobj\n`
    );

    offsets[4] = byteOffset;
    pushStr('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n');

    offsets[5] = byteOffset;
    pushStr('5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n');

    offsets[6] = byteOffset;
    pushStr(`6 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr('endstream\nendobj\n');

    imgEntries.forEach((im) => {
      offsets[im.objId] = byteOffset;
      pushStr(
        `${im.objId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${im.width} /Height ${im.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>\nstream\n`
      );
      pushBytes(im.bytes);
      pushStr('\nendstream\nendobj\n');
    });

    const xrefOffset = byteOffset;
    pushStr(`xref\n0 ${totalObjs + 1}\n`);
    pushStr('0000000000 65535 f \n');
    for (let i = 1; i <= totalObjs; i++) {
      pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }
    pushStr(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

    return new Blob(pdfChunks, { type: 'application/pdf' });
  }

  async function downloadActaPdf() {
    try {
      showToast('Generando PDF del Acta...');
      const snap = getActaSnapshot();
      const blob = await buildActaVectorPdfBlob(snap);
      downloadBlob(blob, buildActaPdfFilename(snap));
      showToast('PDF del Acta descargado');
    } catch (_) {
      showToast('Error al generar el PDF del Acta');
    }
  }

  async function shareActaPdf() {
    try {
      showToast('Generando PDF del Acta...');
      const snap = getActaSnapshot();
      const blob = await buildActaVectorPdfBlob(snap);
      const filename = buildActaPdfFilename(snap);
      const file = new File([blob], filename, { type: 'application/pdf' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `ACTA DE DERECHOS DEL ${snap.calidad} - BICRIM SAN JAVIER`,
          text: `ACTA DE INFORMACIÓN DERECHOS DEL ${snap.calidad}: ${snap.nombre || 'DOCUMENTO OFICIAL'}`,
          files: [file]
        });
        showToast('PDF del Acta enviado');
      } else {
        downloadBlob(blob, filename);
        showToast('PDF del Acta descargado. Adjúntalo para enviar.', 3600);
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      showToast('Error al compartir el PDF del Acta');
    }
  }

  // Exponer puente compatible con ActaDerechosBridge
  window.ActaDerechosBridge = {
    publicarDatos: (datos) => {
      try {
        localStorage.setItem(ACTA_BRIDGE_STORAGE_KEY, JSON.stringify(datos));
      } catch (_) {}
      if (typeof BroadcastChannel !== 'undefined') {
        try {
          const bc = new BroadcastChannel(ACTA_BRIDGE_CHANNEL);
          bc.postMessage({ type: 'CARGAR_DATOS_DETENIDO', payload: datos });
          bc.close();
        } catch (_) {}
      }
    },
    abrirActa: (datos, rutaActa = ACTA_URL_PATH) => {
      window.ActaDerechosBridge.publicarDatos(datos);
      const params = new URLSearchParams();
      Object.entries(datos || {}).forEach(([k, v]) => {
        if (v !== undefined && v !== null && String(v).trim() !== '') {
          params.set(k, String(v).trim());
        }
      });
      const sep = rutaActa.includes('?') ? '&' : '?';
      const url = params.toString() ? `${rutaActa}${sep}${params.toString()}` : rutaActa;
      const win = window.open(url, '_blank');
      if (!win) window.location.href = url;
    }
  };

  function saveFormToStorage() {
    try {
      const data = getFormData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ activeRecordId, data }));
      publishToActaBridge(data);
      updateSaveStatus('Guardado · MAYÚSCULAS');
    } catch (_) {}
  }

  function loadFormFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.data) {
          activeRecordId = parsed.activeRecordId || null;
          applyFormData(parsed.data);
        } else if (parsed) {
          applyFormData(parsed);
        }
      }
    } catch (_) {}

    syncTipoIngresoUI();
    syncProntuarioUI(false);
    syncAsetecUI(false);
    setCurrentDateTime(false);
  }

  // ==================== HISTORIAL DE GUÍAS GUARDADAS ====================
  function getHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function setHistory(list) {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(list));
      syncHistoryToActaBridge(list);
      updateHistoryBadge(list.length);
      return true;
    } catch (_) {
      showToast('Memoria llena: elimina guías antiguas del historial.', 3400);
      return false;
    }
  }

  function updateHistoryBadge(count) {
    const n = typeof count === 'number' ? count : getHistory().length;
    historyBadge.textContent = String(n);
    historyBadge.classList.toggle('hidden', n === 0);
  }

  function hasMeaningfulData(data) {
    const ignore = new Set(['tipoIngreso', 'fechaDia', 'fechaMes', 'fechaAnio', 'horaHH', 'horaMM']);
    return FIELD_IDS.some((id) => !ignore.has(id) && cleanVal(data[id]) !== '');
  }

  function saveCurrentToHistory({ silent = false } = {}) {
    const data = getFormData();
    if (!hasMeaningfulData(data)) {
      if (!silent) showToast('Completa al menos un dato antes de guardar en el historial.');
      return null;
    }

    const list = getHistory();
    const nowIso = new Date().toISOString();
    const sig = getSignatureDataUrl();
    const tipo = getTipoIngreso(data);
    const title = buildHistoryTitle(data);

    let record = null;
    if (activeRecordId) {
      const idx = list.findIndex((item) => item.id === activeRecordId);
      if (idx !== -1) {
        record = {
          ...list[idx],
          updatedAt: nowIso,
          tipoIngreso: tipo,
          title,
          data,
          signature: sig
        };
        list.splice(idx, 1);
        list.unshift(record);
      }
    }

    if (!record) {
      record = {
        id: `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        savedAt: nowIso,
        updatedAt: nowIso,
        tipoIngreso: tipo,
        title,
        data,
        signature: sig
      };
      activeRecordId = record.id;
      list.unshift(record);
    }

    if (setHistory(list)) {
      saveFormToStorage();
      if (!silent) showToast(`Guardada: ${title}`, 3200);
      return record;
    }
    return null;
  }

  function formatDateTimeShort(iso) {
    try {
      const dt = new Date(iso);
      return `${pad2(dt.getDate())}/${pad2(dt.getMonth() + 1)}/${dt.getFullYear()} ${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`;
    } catch (_) {
      return '';
    }
  }

  function renderHistoryList() {
    const list = getHistory();
    const q = cleanVal(historySearch.value);

    const filtered = q
      ? list.filter((item) => {
          const d = item.data || {};
          const haystack = [
            item.title,
            item.tipoIngreso,
            d.nombresApellidos,
            d.cedulaIdentidad,
            d.infopol,
            d.remisoria,
            d.ruc,
            d.rit,
            d.tribunal,
            d.detenidoPor
          ].map(cleanVal).join(' ');
          return haystack.includes(q);
        })
      : list;

    if (filtered.length === 0) {
      historyList.innerHTML = `
        <div class="history-empty">
          ${list.length === 0
            ? 'Aún no hay guías guardadas.<br/>Se guardan automáticamente al enviar o presionando el botón Guardar.'
            : 'No se encontraron guías que coincidan con la búsqueda.'}
        </div>
      `;
      return;
    }

    historyList.innerHTML = filtered.map((item) => {
      const d = item.data || {};
      const tipo = getTipoIngreso(d);
      const pillClass = tipo === 'ARRESTADO' ? 'arrestado' : 'detenido';
      const titleText = escapeHtml(cleanVal(item.title) || buildHistoryTitle(d));
      const infopol = escapeHtml(cleanVal(d.infopol) || 'S/N');
      const fechaDoc = [d.fechaDia, d.fechaMes, d.fechaAnio].filter(Boolean).join(' ') || formatDateTimeShort(item.updatedAt || item.savedAt);
      const isActive = item.id === activeRecordId;

      return `
        <article class="history-card ${isActive ? 'is-active' : ''}" data-id="${escapeHtml(item.id)}">
          <div class="history-card-top">
            <div class="history-name">${titleText}</div>
            <span class="type-pill ${pillClass}">${escapeHtml(tipo)}</span>
          </div>
          <div class="history-meta">
            INFOPOL: <strong>${infopol}</strong> · Fecha: ${escapeHtml(fechaDoc)}<br/>
            Guardado: ${escapeHtml(formatDateTimeShort(item.updatedAt || item.savedAt))}
          </div>
          <div class="history-actions">
            <button type="button" class="h-btn primary" data-action="load" data-id="${escapeHtml(item.id)}">Cargar</button>
            <button type="button" class="h-btn acta" data-action="acta" data-id="${escapeHtml(item.id)}">Acta</button>
            <button type="button" class="h-btn wa" data-action="wa" data-id="${escapeHtml(item.id)}">WhatsApp</button>
            <button type="button" class="h-btn" data-action="pdf" data-id="${escapeHtml(item.id)}">PDF</button>
            <button type="button" class="h-btn danger" data-action="delete" data-id="${escapeHtml(item.id)}" aria-label="Eliminar">✕</button>
          </div>
        </article>
      `;
    }).join('');
  }

  function loadHistoryRecord(id) {
    const item = getHistory().find((r) => r.id === id);
    if (!item) return;

    activeRecordId = item.id;
    applyFormData(item.data || {});
    loadSignatureDataUrl(item.signature || null);
    saveFormToStorage();
    closeModal(historyModal);
    showToast('Guía cargada desde el historial');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function deleteHistoryRecord(id) {
    const ok = window.confirm('¿Deseas eliminar esta guía del historial?');
    if (!ok) return;

    const list = getHistory().filter((r) => r.id !== id);
    if (activeRecordId === id) activeRecordId = null;
    setHistory(list);
    saveFormToStorage();
    renderHistoryList();
    showToast('Guía eliminada del historial');
  }

  async function shareHistoryRecordPdf(id) {
    const item = getHistory().find((r) => r.id === id);
    if (!item) return;
    await sharePdfToWhatsApp(item.data || {}, item.signature || null, { skipAutoHistory: true });
  }

  function shareHistoryRecordWa(id) {
    const item = getHistory().find((r) => r.id === id);
    if (!item) return;
    const text = buildWhatsAppText(item.data || {});
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  }

  function openHistoryRecordActa(id) {
    const item = getHistory().find((r) => r.id === id);
    if (!item) return;
    openActaDerechos(item.data || {}, { skipAutoHistory: true });
  }

  // ==================== FIRMA TÁCTIL (CANVAS) ====================
  function loadSignatureDataUrl(dataUrl) {
    sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
    if (!dataUrl) {
      hasSignature = false;
      sigPlaceholder.classList.remove('hidden');
      saveSignatureToStorage();
      return;
    }

    const img = new Image();
    img.onload = () => {
      sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
      sigCtx.drawImage(img, 0, 0, sigCanvas.width, sigCanvas.height);
      hasSignature = true;
      sigPlaceholder.classList.add('hidden');
      saveSignatureToStorage();
    };
    img.src = dataUrl;
  }

  function initSignaturePad() {
    sigCtx.lineCap = 'round';
    sigCtx.lineJoin = 'round';
    sigCtx.strokeStyle = '#0b1f3a';
    sigCtx.lineWidth = 3.2;

    function getPos(e) {
      const rect = sigCanvas.getBoundingClientRect();
      const scaleX = sigCanvas.width / rect.width;
      const scaleY = sigCanvas.height / rect.height;
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
      };
    }

    sigCanvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sigCanvas.setPointerCapture(e.pointerId);
      isDrawing = true;
      const pos = getPos(e);
      sigCtx.beginPath();
      sigCtx.moveTo(pos.x, pos.y);
      sigCtx.lineTo(pos.x + 0.1, pos.y + 0.1);
      sigCtx.stroke();
      hasSignature = true;
      sigPlaceholder.classList.add('hidden');
    });

    sigCanvas.addEventListener('pointermove', (e) => {
      if (!isDrawing) return;
      e.preventDefault();
      const pos = getPos(e);
      sigCtx.lineTo(pos.x, pos.y);
      sigCtx.stroke();
    });

    function endStroke() {
      if (!isDrawing) return;
      isDrawing = false;
      sigCtx.closePath();
      saveSignatureToStorage();
    }

    sigCanvas.addEventListener('pointerup', endStroke);
    sigCanvas.addEventListener('pointercancel', endStroke);

    try {
      const savedSig = localStorage.getItem(SIG_STORAGE_KEY);
      if (savedSig) loadSignatureDataUrl(savedSig);
    } catch (_) {}
  }

  function saveSignatureToStorage() {
    try {
      if (hasSignature) {
        localStorage.setItem(SIG_STORAGE_KEY, sigCanvas.toDataURL('image/png'));
      } else {
        localStorage.removeItem(SIG_STORAGE_KEY);
      }
    } catch (_) {}
  }

  function clearSignature() {
    sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
    hasSignature = false;
    sigPlaceholder.classList.remove('hidden');
    saveSignatureToStorage();
  }

  function getSignatureDataUrl() {
    return hasSignature ? sigCanvas.toDataURL('image/png') : null;
  }

  // ==================== TEXTO RESUMEN (SIN LÍNEAS DE LLENADO, MAYÚSCULAS) ====================
  function buildWhatsAppText(d) {
    const tipo = getTipoIngreso(d);
    const fechaNacParts = [d.nacDia, d.nacMes, d.nacAnio].filter(Boolean).join(' - ');
    const lugarFechaNac = [d.lugarNacimiento, fechaNacParts].filter(Boolean).join(', ');
    const padres = [d.nombrePadre, d.nombreMadre].filter(Boolean).join(' Y ');
    const hora = (d.horaHH || d.horaMM) ? `${d.horaHH || '00'}:${d.horaMM || '00'}` : '';
    const fechaIngreso = `San Javier, ${d.fechaDia || ''} de ${d.fechaMes || ''} del año ${d.fechaAnio || ''}`;

    const lines = [
      '*POLICIA DE INVESTIGACIONES DE CHILE*',
      '*Brigada de Investigación Criminal San Javier*',
      '',
      `INFOPOL: ${d.infopol}`,
      `Remisoria: ${d.remisoria}`,
      `Orden Egreso: ${d.ordenEgreso}`,
      '',
      `*GUÍA DE INGRESO DE ${tipo}*`,
      fechaIngreso,
      `Hora de Ingreso: ${hora}`,
      '',
      `Nombres y Apellidos: ${d.nombresApellidos}`,
      `Nombres supuesto: ${d.nombresSupuesto}`,
      `Apodos: ${d.apodos}`,
      `Nacionalidad: ${d.nacionalidad}`,
      `Lugar y fecha de nacimiento: ${lugarFechaNac}${d.edad ? `   EDAD: ${d.edad}` : ''}`,
      `Nombre de los padres: ${padres}`,
      `Cédula de Identidad Nº: ${d.cedulaIdentidad}`,
      `Escolaridad: ${d.escolaridad}`,
      `Prontuario penal: ${buildProntuarioText(d)}`,
      `Profesión u oficio: ${d.profesionOficio}`,
      `Lugar de Trabajo: ${d.lugarTrabajo}`,
      `Estado Civil: ${d.estadoCivil}`,
      `Nombre de Cónyuge: ${d.nombreConyuge}`,
      `Nombre de Conviviente: ${d.nombreConviviente}`,
      `Domicilio: ${d.domicilio}`,
      `Comuna: ${d.comuna}`,
      `Fono: ${d.fono}`,
      `Quien ingresa detenido por: ${d.detenidoPor}`,
      `RUC Nº: ${d.ruc}   RIT Nº: ${d.rit}   ROL N°: ${d.rol}   Fecha orden: ${d.fechaOrden}`,
      `Tribunal: ${d.tribunal}`,
      `Deuda Pensión Alimentos: $ ${d.deudaAlimentos}`,
      `Lugar de detención: ${d.lugarDetencion}`,
      `Oficial Aprehensor: ${d.oficialAprehensor}`,
      `Asetec: ${buildAsetecText(d)}`,
      `Avisa a: ${d.avisaA}`
    ];

    return lines.join('\n');
  }

  // ==================== GENERADOR DE DOCUMENTO OFICIAL (ARIAL, SIN LÍNEAS DE CAMPO) ====================
  function wrapTextLines(ctx, text, maxWidth) {
    const clean = cleanVal(text);
    if (!clean) return [''];
    const paragraphs = clean.split(/\r?\n/);
    const lines = [];

    paragraphs.forEach((paragraph) => {
      const words = paragraph.split(/\s+/).filter(Boolean);
      if (words.length === 0) {
        lines.push('');
        return;
      }
      let current = words[0];
      for (let i = 1; i < words.length; i++) {
        const candidate = `${current} ${words[i]}`;
        if (ctx.measureText(candidate).width <= maxWidth) {
          current = candidate;
        } else {
          lines.push(current);
          current = words[i];
        }
      }
      lines.push(current);
    });

    return lines;
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function buildLugarFechaNacText(d) {
    const fechaNacStr = [d.nacDia, d.nacMes, d.nacAnio].filter(Boolean).join(' - ');
    const lugarFecha = [cleanVal(d.lugarNacimiento), fechaNacStr].filter(Boolean).join(', ');
    const edad = cleanVal(d.edad);
    if (lugarFecha && edad) return `${lugarFecha}   EDAD: ${edad}`;
    if (lugarFecha) return lugarFecha;
    if (edad) return `EDAD: ${edad}`;
    return '';
  }

  async function renderOfficialDocumentCanvas(d, sigOverride = undefined) {
    // Hoja Oficio Chileno (216 x 330 mm / 8.5 x 13 in) a 300 DPI (2550 x 3900 px)
    const SCALE = 2;
    const W = 1275;
    const marginX = 86;
    const contentW = W - marginX * 2;
    const fontRegular = '24px Arial, Helvetica, sans-serif';
    const fontBold = 'bold 24px Arial, Helvetica, sans-serif';
    const fontVal = '24px Arial, Helvetica, sans-serif';
    const lineH = 37;

    const tipo = getTipoIngreso(d);
    const padresStr = [cleanVal(d.nombrePadre), cleanVal(d.nombreMadre)].filter(Boolean).join(' Y ');

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');

    // Columna fija para alinear los ":" de la tabla principal igual al documento original
    const colonX = marginX + 362;
    const valColX = colonX + 20;
    const tabbedValW = W - marginX - valColX;

    // 1) Bloque principal tabulado (orden exacto del documento original)
    const tabbedRows = [
      { label: 'Nombres y Apellidos', value: d.nombresApellidos },
      { label: 'Nombres supuesto', value: d.nombresSupuesto },
      { label: 'Apodos', value: d.apodos },
      { label: 'Nacionalidad', value: d.nacionalidad },
      { label: 'Lugar y fecha de nacimiento', value: buildLugarFechaNacText(d), rawFormatted: true },
      { label: 'Nombre de los padres', value: padresStr },
      { label: 'Cédula de Identidad Nº', value: d.cedulaIdentidad },
      { label: 'Escolaridad', value: d.escolaridad },
      { label: 'Prontuario penal', value: buildProntuarioText(d), highlightRed: isReorpe(d.prontuarioPenal) },
      { label: 'Profesión u oficio', value: d.profesionOficio },
      { label: 'Lugar de Trabajo', value: d.lugarTrabajo },
      { label: 'Estado Civil', value: d.estadoCivil },
      { label: 'Nombre de Cónyuge', value: d.nombreConyuge },
      { label: 'Nombre de Conviviente', value: d.nombreConviviente },
      { label: 'Domicilio', value: d.domicilio },
      { label: 'Comuna', value: d.comuna },
      { label: 'Fono', value: d.fono }
    ];

    // 2) Bloque inferior de detención y causa (orden exacto del documento original)
    const inlineRows = [
      { label: 'Quien ingresa detenido por:', value: d.detenidoPor },
      { type: 'rucRow' },
      { label: 'Tribunal:', value: d.tribunal },
      { label: 'Deuda Pensión Alimentos: $', value: d.deudaAlimentos },
      { label: 'Lugar de detención:', value: d.lugarDetencion },
      { label: 'Oficial Aprehensor:', value: d.oficialAprehensor },
      { label: 'Asetec:', value: buildAsetecText(d), minLines: 2, highlightRed: isReorpe(d.asetecTipo) },
      { label: 'Avisa a:', value: d.avisaA }
    ];

    // Calcular altura lógica total para que nunca se corte texto
    let estimatedBodyH = 0;
    mCtx.font = fontVal;
    tabbedRows.forEach((row) => {
      const text = row.rawFormatted ? row.value : cleanVal(row.value);
      const lines = wrapTextLines(mCtx, text, tabbedValW);
      estimatedBodyH += Math.max(1, lines.length) * lineH + 5;
    });

    inlineRows.forEach((row) => {
      if (row.type === 'rucRow') {
        estimatedBodyH += lineH * 1.5 + 8;
        return;
      }
      mCtx.font = fontBold;
      const lw = mCtx.measureText(row.label).width + 12;
      mCtx.font = fontVal;
      const text = cleanVal(row.value);
      const lines = wrapTextLines(mCtx, text, Math.max(240, contentW - lw));
      const count = Math.max(row.minLines || 1, lines.length);
      estimatedBodyH += count * lineH + 7;
    });

    // Altura mínima Hoja Oficio (1950px lógicos = 3900px a 300 DPI)
    const H = Math.max(1950, 680 + estimatedBodyH + 240);

    const canvas = document.createElement('canvas');
    canvas.width = W * SCALE;
    canvas.height = H * SCALE;
    const ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Fondo blanco limpio
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    let y = 84;

    // 1. Encabezado institucional a la izquierda (igual a la foto 2)
    ctx.fillStyle = '#000000';
    ctx.font = '24px Arial, Helvetica, sans-serif';
    ctx.fillText('POLICIA DE INVESTIGACIONES DE CHILE', marginX, y);
    y += 30;

    ctx.font = '21px Arial, Helvetica, sans-serif';
    const brigadaText = 'Brigada de Investigación Criminal San Javier';
    const brigadaX = marginX + 26;
    ctx.fillText(brigadaText, brigadaX, y);
    const brigadaW = ctx.measureText(brigadaText).width;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(brigadaX, y + 4);
    ctx.lineTo(brigadaX + brigadaW, y + 4);
    ctx.stroke();

    // 2. INFOPOL / Remisoria / Orden Egreso al costado derecho (igual a la foto 2)
    const metaRightX = W - marginX - 410;
    const metaMaxW = W - marginX - metaRightX;
    let metaY = y + 36;
    const topMeta = [
      { label: 'INFOPOL :', value: d.infopol },
      { label: 'Remisoria :', value: d.remisoria },
      { label: 'Orden Egreso:', value: d.ordenEgreso }
    ];
    topMeta.forEach((item) => {
      ctx.font = fontBold;
      ctx.fillText(item.label, metaRightX, metaY);
      const lw = ctx.measureText(item.label).width + 10;
      ctx.font = fontVal;
      const valTxt = cleanVal(item.value);
      if (valTxt) {
        ctx.fillText(valTxt, metaRightX + lw, metaY, Math.max(80, metaMaxW - lw));
      }
      metaY += 34;
    });

    y = metaY + 26;

    // 3. Título principal centrado y subrayado (DETENIDO / ARRESTADO)
    ctx.font = 'bold 28px Arial, Helvetica, sans-serif';
    const title = `GUÍA DE INGRESO DE ${tipo}`;
    const titleW = ctx.measureText(title).width;
    const titleX = (W - titleW) / 2;
    ctx.fillText(title, titleX, y);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(titleX, y + 6);
    ctx.lineTo(titleX + titleW, y + 6);
    ctx.stroke();

    // 3 espacios (3 líneas en blanco) después del título
    y += lineH * 3 + 16;

    // 4. Fecha y Hora de Ingreso
    ctx.font = fontRegular;
    const fechaStr = `San Javier, ${d.fechaDia || ''} de ${d.fechaMes || ''} del año ${d.fechaAnio || ''}`;
    ctx.fillText(fechaStr, marginX, y, contentW);
    y += lineH + 2;

    ctx.font = fontBold;
    const hLabel = 'Hora de Ingreso:';
    ctx.fillText(hLabel, marginX, y);
    const hLabelW = ctx.measureText(hLabel).width + 10;
    ctx.font = fontVal;
    const horaVal = (d.horaHH || d.horaMM) ? `${d.horaHH || '00'}:${d.horaMM || '00'}` : '';
    if (horaVal) ctx.fillText(horaVal, marginX + hLabelW, y);

    // 2 espacios (2 líneas en blanco) después de Hora de Ingreso
    y += lineH * 2 + 16;

    // 5. Bloque principal tabulado (Nombres y Apellidos -> Fono)
    tabbedRows.forEach((row) => {
      ctx.fillStyle = '#000000';
      ctx.font = fontBold;
      ctx.fillText(row.label, marginX, y);
      ctx.fillText(':', colonX, y);

      ctx.fillStyle = row.highlightRed ? '#dc2626' : '#000000';
      ctx.font = row.highlightRed ? fontBold : fontVal;
      const formattedValue = row.rawFormatted ? row.value : cleanVal(row.value);
      const lines = wrapTextLines(ctx, formattedValue, tabbedValW);

      lines.forEach((lineText) => {
        if (lineText) ctx.fillText(lineText, valColX, y, tabbedValW);
        y += lineH;
      });
      ctx.fillStyle = '#000000';
      y += 5;
    });

    // 2 espacios (2 líneas en blanco) después de Fono
    y += lineH * 2;

    // 6. Bloque inferior (Quien ingresa detenido por -> Avisa a)
    inlineRows.forEach((row) => {
      if (row.type === 'rucRow') {
        const segments = [
          { lbl: 'RUC Nº:', val: cleanVal(d.ruc) },
          { lbl: 'RIT Nº:', val: cleanVal(d.rit) },
          { lbl: 'ROL N°:', val: cleanVal(d.rol) },
          { lbl: 'Fecha orden:', val: cleanVal(d.fechaOrden) }
        ];

        let curX = marginX;
        segments.forEach((seg, idx) => {
          ctx.font = fontBold;
          const lblW = ctx.measureText(seg.lbl).width;
          ctx.font = fontVal;
          const valW = Math.max(seg.val ? ctx.measureText(seg.val).width : 72, 40);
          const segW = lblW + 8 + valW + (idx < segments.length - 1 ? 26 : 0);

          if (curX > marginX && curX + segW > W - marginX) {
            y += lineH;
            curX = marginX;
          }

          ctx.font = fontBold;
          ctx.fillText(seg.lbl, curX, y);
          curX += lblW + 8;

          ctx.font = fontVal;
          if (seg.val) {
            ctx.fillText(seg.val, curX, y, Math.max(80, W - marginX - curX));
          }
          curX += valW + 26;
        });

        y += lineH + 7;
        return;
      }

      ctx.fillStyle = '#000000';
      ctx.font = fontBold;
      ctx.fillText(row.label, marginX, y);
      const labelW = ctx.measureText(row.label).width + 12;
      const valX = marginX + labelW;
      const maxFirstW = Math.max(240, contentW - labelW);

      ctx.fillStyle = row.highlightRed ? '#dc2626' : '#000000';
      ctx.font = row.highlightRed ? fontBold : fontVal;
      const formattedValue = cleanVal(row.value);
      const lines = wrapTextLines(ctx, formattedValue, maxFirstW);

      lines.forEach((lineText, idx) => {
        const tx = idx === 0 ? valX : marginX;
        const maxW = idx === 0 ? maxFirstW : contentW;
        if (lineText) ctx.fillText(lineText, tx, y, maxW);
        y += lineH;
      });
      ctx.fillStyle = '#000000';

      if (row.minLines && lines.length < row.minLines) {
        y += (row.minLines - lines.length) * lineH;
      }

      y += 7;
    });

    // 7. Firma Aprehensor (abajo derecha)
    const sigUrl = sigOverride !== undefined ? sigOverride : getSignatureDataUrl();
    const sigImg = await loadImage(sigUrl);
    const sigBlockW = 390;
    const sigBlockX = W - marginX - sigBlockW;
    const sigLineY = Math.max(y + 115, H - 125);

    if (sigImg) {
      const maxSigW = 340;
      const maxSigH = 115;
      const ratio = Math.min(maxSigW / sigImg.width, maxSigH / sigImg.height);
      const drawW = sigImg.width * ratio;
      const drawH = sigImg.height * ratio;
      const drawX = sigBlockX + (sigBlockW - drawW) / 2;
      const drawY = sigLineY - drawH + 12;
      ctx.drawImage(sigImg, drawX, drawY, drawW, drawH);
    }

    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sigBlockX, sigLineY);
    ctx.lineTo(sigBlockX + sigBlockW, sigLineY);
    ctx.stroke();

    ctx.fillStyle = '#000000';
    ctx.font = 'bold 23px Arial, Helvetica, sans-serif';
    const sigCaption = 'Firma Aprehensor';
    const sigCapW = ctx.measureText(sigCaption).width;
    ctx.fillText(sigCaption, sigBlockX + (sigBlockW - sigCapW) / 2, sigLineY + 32);

    return canvas;
  }

  // ==================== GENERADOR PDF VECTORIAL 1.4 (NITIDEZ INFINITA, 100% OFFLINE) ====================
  function dataUrlToUint8Array(dataUrl) {
    const base64 = dataUrl.split(',')[1];
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  function sanitizeWinAnsi(str) {
    return (str || '')
      .toString()
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/\u2026/g, '...')
      .replace(/\u00A0/g, ' ');
  }

  function encodeWinAnsiPdfLiteral(str) {
    const clean = sanitizeWinAnsi(str);
    const bytes = [0x28]; // '('
    for (let i = 0; i < clean.length; i++) {
      let code = clean.charCodeAt(i);
      if (code > 255) code = 63; // '?'
      if (code === 0x28 || code === 0x29 || code === 0x5C) {
        bytes.push(0x5C); // escape (, ), \
      }
      bytes.push(code);
    }
    bytes.push(0x29); // ')'
    return new Uint8Array(bytes);
  }

  async function buildSignatureJpegBytes(sigUrl) {
    const img = await loadImage(sigUrl);
    if (!img) return null;
    const c = document.createElement('canvas');
    c.width = img.width || 600;
    c.height = img.height || 220;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return {
      bytes: dataUrlToUint8Array(c.toDataURL('image/jpeg', 0.96)),
      width: c.width,
      height: c.height
    };
  }

  async function buildVectorPdfBlob(d, sigOverride = undefined) {
    // Hoja Oficio Chileno: 216 x 330 mm (8.5 x 13 in = 612 x 936 pt)
    const pageW = 612;
    const marginX = 44;
    const contentW = pageW - marginX * 2;
    const fs = 11;
    const lineH = 16.8;

    const tipo = getTipoIngreso(d);
    const padresStr = [cleanVal(d.nombrePadre), cleanVal(d.nombreMadre)].filter(Boolean).join(' Y ');

    // Canvas auxiliar para medir anchos exactos de Arial/Helvetica en puntos
    const mCanvas = document.createElement('canvas');
    const mCtx = mCanvas.getContext('2d');
    function measurePt(text, size, bold = false) {
      mCtx.font = `${bold ? 'bold ' : ''}${size}px Arial, Helvetica, sans-serif`;
      return mCtx.measureText(text || '').width;
    }

    function wrapPt(text, maxW, size, bold = false) {
      const clean = sanitizeWinAnsi(text);
      if (!clean) return [''];
      const paragraphs = clean.split(/\r?\n/);
      const out = [];
      paragraphs.forEach((p) => {
        const words = p.split(/\s+/).filter(Boolean);
        if (!words.length) {
          out.push('');
          return;
        }
        let current = words[0];
        for (let i = 1; i < words.length; i++) {
          const cand = `${current} ${words[i]}`;
          if (measurePt(cand, size, bold) <= maxW) {
            current = cand;
          } else {
            out.push(current);
            current = words[i];
          }
        }
        out.push(current);
      });
      return out;
    }

    const colonX = marginX + 172;
    const valColX = colonX + 10;
    const tabbedValW = pageW - marginX - valColX;

    const tabbedRows = [
      { label: 'Nombres y Apellidos', value: d.nombresApellidos },
      { label: 'Nombres supuesto', value: d.nombresSupuesto },
      { label: 'Apodos', value: d.apodos },
      { label: 'Nacionalidad', value: d.nacionalidad },
      { label: 'Lugar y fecha de nacimiento', value: buildLugarFechaNacText(d), rawFormatted: true },
      { label: 'Nombre de los padres', value: padresStr },
      { label: 'Cédula de Identidad Nº', value: d.cedulaIdentidad },
      { label: 'Escolaridad', value: d.escolaridad },
      { label: 'Prontuario penal', value: buildProntuarioText(d), highlightRed: isReorpe(d.prontuarioPenal) },
      { label: 'Profesión u oficio', value: d.profesionOficio },
      { label: 'Lugar de Trabajo', value: d.lugarTrabajo },
      { label: 'Estado Civil', value: d.estadoCivil },
      { label: 'Nombre de Cónyuge', value: d.nombreConyuge },
      { label: 'Nombre de Conviviente', value: d.nombreConviviente },
      { label: 'Domicilio', value: d.domicilio },
      { label: 'Comuna', value: d.comuna },
      { label: 'Fono', value: d.fono }
    ];

    const inlineRows = [
      { label: 'Quien ingresa detenido por:', value: d.detenidoPor },
      { type: 'rucRow' },
      { label: 'Tribunal:', value: d.tribunal },
      { label: 'Deuda Pensión Alimentos: $', value: d.deudaAlimentos },
      { label: 'Lugar de detención:', value: d.lugarDetencion },
      { label: 'Oficial Aprehensor:', value: d.oficialAprehensor },
      { label: 'Asetec:', value: buildAsetecText(d), minLines: 2, highlightRed: isReorpe(d.asetecTipo) },
      { label: 'Avisa a:', value: d.avisaA }
    ];

    // Recolectamos operaciones en coordenadas top-down primero para calcular altura exacta
    const ops = [];
    let y = 42;

    // 1. Cabecera institucional izquierda
    ops.push({ type: 'text', x: marginX, y, size: 11.5, bold: false, text: 'POLICIA DE INVESTIGACIONES DE CHILE' });
    y += 14.5;

    const brigadaText = 'Brigada de Investigación Criminal San Javier';
    const brigadaX = marginX + 12;
    const brigadaW = measurePt(brigadaText, 10, false);
    ops.push({ type: 'text', x: brigadaX, y, size: 10, bold: false, text: brigadaText });
    ops.push({ type: 'line', x1: brigadaX, y1: y + 2, x2: brigadaX + brigadaW, y2: y + 2, lw: 0.75 });

    // 2. INFOPOL / Remisoria / Orden Egreso al costado derecho (como la foto 2)
    const metaRightX = pageW - marginX - 198;
    let metaY = y + 17;
    [
      { label: 'INFOPOL :', value: d.infopol },
      { label: 'Remisoria :', value: d.remisoria },
      { label: 'Orden Egreso:', value: d.ordenEgreso }
    ].forEach((item) => {
      ops.push({ type: 'text', x: metaRightX, y: metaY, size: fs, bold: true, text: item.label });
      const lw = measurePt(item.label, fs, true) + 5;
      const valTxt = cleanVal(item.value);
      if (valTxt) {
        ops.push({ type: 'text', x: metaRightX + lw, y: metaY, size: fs, bold: false, text: valTxt });
      }
      metaY += 16;
    });

    y = metaY + 12;

    // 3. Título centrado y subrayado
    const title = `GUÍA DE INGRESO DE ${tipo}`;
    const titleW = measurePt(title, 13, true);
    const titleX = (pageW - titleW) / 2;
    ops.push({ type: 'text', x: titleX, y, size: 13, bold: true, text: title });
    ops.push({ type: 'line', x1: titleX, y1: y + 2.8, x2: titleX + titleW, y2: y + 2.8, lw: 1.1 });

    // 3 espacios (3 líneas en blanco) después del título
    y += lineH * 3 + 8;

    // 4. Fecha y Hora de Ingreso
    const fechaStr = `San Javier, ${d.fechaDia || ''} de ${d.fechaMes || ''} del año ${d.fechaAnio || ''}`;
    ops.push({ type: 'text', x: marginX, y, size: fs, bold: false, text: fechaStr });
    y += lineH + 1;

    const hLabel = 'Hora de Ingreso:';
    const horaVal = (d.horaHH || d.horaMM) ? `${d.horaHH || '00'}:${d.horaMM || '00'}` : '';
    ops.push({ type: 'text', x: marginX, y, size: fs, bold: true, text: hLabel });
    if (horaVal) {
      ops.push({ type: 'text', x: marginX + measurePt(hLabel, fs, true) + 5, y, size: fs, bold: false, text: horaVal });
    }

    // 2 espacios (2 líneas en blanco) después de Hora de Ingreso
    y += lineH * 2 + 8;

    // 5. Bloque principal tabulado (Nombres y Apellidos -> Fono)
    tabbedRows.forEach((row) => {
      ops.push({ type: 'text', x: marginX, y, size: fs, bold: true, text: row.label });
      ops.push({ type: 'text', x: colonX, y, size: fs, bold: true, text: ':' });

      const formatted = row.rawFormatted ? row.value : cleanVal(row.value);
      const isRed = Boolean(row.highlightRed);
      const lines = wrapPt(formatted, tabbedValW, fs, isRed);
      lines.forEach((ln) => {
        if (ln) ops.push({ type: 'text', x: valColX, y, size: fs, bold: isRed, color: isRed ? 'red' : 'black', text: ln });
        y += lineH;
      });
      y += 1.2;
    });

    // 2 espacios (2 líneas en blanco) después de Fono
    y += lineH * 2;

    // 6. Bloque inferior (Quien ingresa detenido por -> Avisa a)
    inlineRows.forEach((row) => {
      if (row.type === 'rucRow') {
        const segments = [
          { lbl: 'RUC Nº:', val: cleanVal(d.ruc) },
          { lbl: 'RIT Nº:', val: cleanVal(d.rit) },
          { lbl: 'ROL N°:', val: cleanVal(d.rol) },
          { lbl: 'Fecha orden:', val: cleanVal(d.fechaOrden) }
        ];
        let curX = marginX;
        segments.forEach((seg, idx) => {
          const lblW = measurePt(seg.lbl, fs, true);
          const valW = Math.max(seg.val ? measurePt(seg.val, fs, false) : 34, 20);
          const segW = lblW + 4 + valW + (idx < segments.length - 1 ? 12 : 0);

          if (curX > marginX && curX + segW > pageW - marginX) {
            y += lineH;
            curX = marginX;
          }

          ops.push({ type: 'text', x: curX, y, size: fs, bold: true, text: seg.lbl });
          curX += lblW + 4;
          if (seg.val) {
            ops.push({ type: 'text', x: curX, y, size: fs, bold: false, text: seg.val });
          }
          curX += valW + 12;
        });
        y += lineH + 3;
        return;
      }

      ops.push({ type: 'text', x: marginX, y, size: fs, bold: true, text: row.label });
      const lw = measurePt(row.label, fs, true) + 6;
      const maxFirstW = Math.max(120, contentW - lw);
      const formatted = cleanVal(row.value);
      const isRed = Boolean(row.highlightRed);
      const lines = wrapPt(formatted, maxFirstW, fs, isRed);

      lines.forEach((ln, idx) => {
        const tx = idx === 0 ? marginX + lw : marginX;
        if (ln) ops.push({ type: 'text', x: tx, y, size: fs, bold: isRed, color: isRed ? 'red' : 'black', text: ln });
        y += lineH;
      });

      if (row.minLines && lines.length < row.minLines) {
        y += (row.minLines - lines.length) * lineH;
      }
      y += 2;
    });

    // 7. Firma Aprehensor (abajo derecha — Hoja Oficio 936 pt)
    const pageH = Math.max(936, Math.ceil(y + 104));
    const sigBlockW = 190;
    const sigBlockX = pageW - marginX - sigBlockW;
    const sigLineY = Math.max(y + 56, pageH - 60);

    const sigUrl = sigOverride !== undefined ? sigOverride : getSignatureDataUrl();
    const sigJpeg = await buildSignatureJpegBytes(sigUrl);

    if (sigJpeg) {
      const maxSigW = 160;
      const maxSigH = 54;
      const ratio = Math.min(maxSigW / sigJpeg.width, maxSigH / sigJpeg.height);
      const drawW = Number((sigJpeg.width * ratio).toFixed(2));
      const drawH = Number((sigJpeg.height * ratio).toFixed(2));
      const drawX = Number((sigBlockX + (sigBlockW - drawW) / 2).toFixed(2));
      const drawBottomPdfY = Number((pageH - sigLineY + 2).toFixed(2));
      ops.push({ type: 'image', x: drawX, yPdf: drawBottomPdfY, w: drawW, h: drawH });
    }

    ops.push({ type: 'line', x1: sigBlockX, y1: sigLineY, x2: sigBlockX + sigBlockW, y2: sigLineY, lw: 0.9 });
    const sigCaption = 'Firma Aprehensor';
    const sigCapW = measurePt(sigCaption, fs, true);
    ops.push({
      type: 'text',
      x: sigBlockX + (sigBlockW - sigCapW) / 2,
      y: sigLineY + 14,
      size: fs,
      bold: true,
      text: sigCaption
    });

    // Construir stream de contenido PDF en bytes (WinAnsi)
    const asciiEnc = new TextEncoder();
    const streamChunks = [];
    function pushStreamStr(s) {
      streamChunks.push(asciiEnc.encode(s));
    }

    // Color negro para texto y trazos
    pushStreamStr('0 0 0 rg 0 0 0 RG\n');

    ops.forEach((op) => {
      if (op.type === 'image') {
        pushStreamStr(`q\n${op.w} 0 0 ${op.h} ${op.x} ${op.yPdf} cm\n/Im0 Do\nQ\n`);
      } else if (op.type === 'line') {
        const py1 = (pageH - op.y1).toFixed(2);
        const py2 = (pageH - op.y2).toFixed(2);
        pushStreamStr(`${op.lw} w ${op.x1.toFixed(2)} ${py1} m ${op.x2.toFixed(2)} ${py2} l S\n`);
      } else if (op.type === 'text') {
        const py = (pageH - op.y).toFixed(2);
        const fontRef = op.bold ? '/F2' : '/F1';
        if (op.color === 'red') {
          pushStreamStr('0.86 0.15 0.15 rg\n');
        }
        pushStreamStr(`BT ${fontRef} ${op.size} Tf 1 0 0 1 ${op.x.toFixed(2)} ${py} Tm `);
        streamChunks.push(encodeWinAnsiPdfLiteral(op.text));
        pushStreamStr(' Tj ET\n');
        if (op.color === 'red') {
          pushStreamStr('0 0 0 rg\n');
        }
      }
    });

    let streamLen = 0;
    streamChunks.forEach((c) => { streamLen += c.length; });
    const contentBytes = new Uint8Array(streamLen);
    let pos = 0;
    streamChunks.forEach((c) => {
      contentBytes.set(c, pos);
      pos += c.length;
    });

    // Ensamblar documento PDF 1.4
    const pdfChunks = [];
    let byteOffset = 0;
    function pushBytes(u8) {
      pdfChunks.push(u8);
      byteOffset += u8.length;
    }
    function pushStr(s) {
      pushBytes(asciiEnc.encode(s));
    }

    const offsets = [0];
    const hasImg = Boolean(sigJpeg);
    const totalObjs = hasImg ? 7 : 6; // 1..6 ó 1..7 (Size = totalObjs + 1)

    pushStr('%PDF-1.4\n');
    pushBytes(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));

    // 1: Catalog
    offsets[1] = byteOffset;
    pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    // 2: Pages
    offsets[2] = byteOffset;
    pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

    // 3: Page
    offsets[3] = byteOffset;
    const xobjPart = hasImg ? ' /XObject << /Im0 7 0 R >>' : '';
    pushStr(
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] ` +
      `/Resources << /Font << /F1 4 0 R /F2 5 0 R >>${xobjPart} >> /Contents 6 0 R >>\nendobj\n`
    );

    // 4: Font Helvetica Regular (equivalente métrico vectorial de Arial)
    offsets[4] = byteOffset;
    pushStr('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n');

    // 5: Font Helvetica Bold
    offsets[5] = byteOffset;
    pushStr('5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n');

    // 6: Content Stream
    offsets[6] = byteOffset;
    pushStr(`6 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr('endstream\nendobj\n');

    // 7: Optional Signature Image XObject
    if (hasImg) {
      offsets[7] = byteOffset;
      pushStr(
        `7 0 obj\n<< /Type /XObject /Subtype /Image /Width ${sigJpeg.width} /Height ${sigJpeg.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${sigJpeg.bytes.length} >>\nstream\n`
      );
      pushBytes(sigJpeg.bytes);
      pushStr('\nendstream\nendobj\n');
    }

    // xref
    const xrefOffset = byteOffset;
    pushStr(`xref\n0 ${totalObjs + 1}\n`);
    pushStr('0000000000 65535 f \n');
    for (let i = 1; i <= totalObjs; i++) {
      pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }

    pushStr(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

    return new Blob(pdfChunks, { type: 'application/pdf' });
  }

  // ==================== VERSIÓN IMPRIMIBLE (ARIAL, SIN LÍNEAS DE CAMPO) ====================
  function renderPrintDocument(d) {
    const v = (val) => escapeHtml(cleanVal(val));
    const tipo = getTipoIngreso(d);
    const sigUrl = getSignatureDataUrl();
    const fechaNac = [d.nacDia, d.nacMes, d.nacAnio].filter(Boolean).join(' - ');
    const lugarFecha = [d.lugarNacimiento, fechaNac].filter(Boolean).join(', ');
    const padres = [d.nombrePadre, d.nombreMadre].filter(Boolean).join(' Y ');
    const hora = (d.horaHH || d.horaMM) ? `${d.horaHH || '00'}:${d.horaMM || '00'}` : '';

    printDocument.innerHTML = `
      <div class="p-header">
        <div class="p-inst">POLICIA DE INVESTIGACIONES DE CHILE</div>
        <div class="p-unit"><span>Brigada de Investigación Criminal San Javier</span></div>
      </div>

      <div class="p-meta-right">
        <div><strong>INFOPOL :</strong> <span class="p-val-inline">${v(d.infopol)}</span></div>
        <div><strong>Remisoria :</strong> <span class="p-val-inline">${v(d.remisoria)}</span></div>
        <div><strong>Orden Egreso:</strong> <span class="p-val-inline">${v(d.ordenEgreso)}</span></div>
      </div>

      <div class="p-title"><span>GUÍA DE INGRESO DE ${escapeHtml(tipo)}</span></div>

      <div class="p-date-line">
        San Javier, ${v(d.fechaDia)} de ${v(d.fechaMes)} del año ${v(d.fechaAnio)}
      </div>
      <div class="p-hour-line">
        <strong>Hora de Ingreso:</strong> ${escapeHtml(hora)}
      </div>

      <div class="p-row"><span class="p-label">Nombres y Apellidos:</span><span class="p-val">${v(d.nombresApellidos)}</span></div>
      <div class="p-row"><span class="p-label">Nombres supuesto:</span><span class="p-val">${v(d.nombresSupuesto)}</span></div>
      <div class="p-row"><span class="p-label">Apodos:</span><span class="p-val">${v(d.apodos)}</span></div>
      <div class="p-row"><span class="p-label">Nacionalidad:</span><span class="p-val">${v(d.nacionalidad)}</span></div>
      <div class="p-row">
        <span class="p-label">Lugar y fecha de nacimiento:</span>
        <span class="p-val">${escapeHtml(buildLugarFechaNacText(d))}</span>
      </div>
      <div class="p-row"><span class="p-label">Nombre de los padres:</span><span class="p-val">${escapeHtml(padres)}</span></div>
      <div class="p-row"><span class="p-label">Cédula de Identidad Nº:</span><span class="p-val">${v(d.cedulaIdentidad)}</span></div>
      <div class="p-row"><span class="p-label">Escolaridad:</span><span class="p-val">${v(d.escolaridad)}</span></div>
      <div class="p-row"><span class="p-label">Prontuario penal:</span><span class="p-val ${isReorpe(d.prontuarioPenal) ? 'p-reorpe' : ''}">${escapeHtml(buildProntuarioText(d))}</span></div>
      <div class="p-row"><span class="p-label">Profesión u oficio:</span><span class="p-val">${v(d.profesionOficio)}</span></div>
      <div class="p-row"><span class="p-label">Lugar de Trabajo:</span><span class="p-val">${v(d.lugarTrabajo)}</span></div>
      <div class="p-row"><span class="p-label">Estado Civil:</span><span class="p-val">${v(d.estadoCivil)}</span></div>
      <div class="p-row"><span class="p-label">Nombre de Cónyuge:</span><span class="p-val">${v(d.nombreConyuge)}</span></div>
      <div class="p-row"><span class="p-label">Nombre de Conviviente:</span><span class="p-val">${v(d.nombreConviviente)}</span></div>
      <div class="p-row"><span class="p-label">Domicilio:</span><span class="p-val">${v(d.domicilio)}</span></div>
      <div class="p-row"><span class="p-label">Comuna:</span><span class="p-val">${v(d.comuna)}</span></div>
      <div class="p-row p-row-fono"><span class="p-label">Fono:</span><span class="p-val">${v(d.fono)}</span></div>
      <div class="p-row"><span class="p-label">Quien ingresa detenido por:</span><span class="p-val">${v(d.detenidoPor)}</span></div>
      <div class="p-row">
        <span class="p-label">RUC Nº:</span><span class="p-val-inline">${v(d.ruc)}</span>
        <span class="p-label">RIT Nº:</span><span class="p-val-inline">${v(d.rit)}</span>
        <span class="p-label">ROL N°:</span><span class="p-val-inline">${v(d.rol)}</span>
        <span class="p-label">Fecha orden:</span><span class="p-val-inline">${v(d.fechaOrden)}</span>
      </div>
      <div class="p-row"><span class="p-label">Tribunal:</span><span class="p-val">${v(d.tribunal)}</span></div>
      <div class="p-row"><span class="p-label">Deuda Pensión Alimentos: $</span><span class="p-val">${v(d.deudaAlimentos)}</span></div>
      <div class="p-row"><span class="p-label">Lugar de detención:</span><span class="p-val">${v(d.lugarDetencion)}</span></div>
      <div class="p-row"><span class="p-label">Oficial Aprehensor:</span><span class="p-val">${v(d.oficialAprehensor)}</span></div>

      <div class="p-asetec-box">
        <span class="p-label">Asetec:</span>
        <div class="p-asetec-text ${isReorpe(d.asetecTipo) ? 'p-reorpe' : ''}">${escapeHtml(buildAsetecText(d))}</div>
      </div>

      <div class="p-row"><span class="p-label">Avisa a:</span><span class="p-val">${v(d.avisaA)}</span></div>

      <div class="p-sig-block">
        <div class="p-sig-inner">
          ${sigUrl ? `<img class="p-sig-img" src="${sigUrl}" alt="Firma Aprehensor" />` : '<div style="height:54pt;"></div>'}
          <div class="p-sig-line">Firma Aprehensor</div>
        </div>
      </div>
    `;
  }

  // ==================== ENVÍO PDF POR WHATSAPP Y EXPORTACIONES ====================
  function buildPdfFileName(d) {
    const tipo = getTipoIngreso(d);
    const nombre = (cleanVal(d.nombresApellidos) || 'SIN_NOMBRE')
      .replace(/[^A-Z0-9Ñ]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 36);
    const ci = (formatRutValue(d.cedulaIdentidad) || 'SIN_CI')
      .replace(/[^A-Z0-9Ñ.-]+/g, '_');
    return `GUIA_DE_${tipo}_${nombre}_${ci}.pdf`;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  async function sharePdfToWhatsApp(customData = null, customSig = undefined, { skipAutoHistory = false } = {}) {
    try {
      showToast('Generando documento PDF...');
      const data = customData || getFormData();
      if (!skipAutoHistory && hasMeaningfulData(data)) {
        saveCurrentToHistory({ silent: true });
      }

      const pdfBlob = await buildVectorPdfBlob(data, customSig);
      const filename = buildPdfFileName(data);
      const pdfFile = new File([pdfBlob], filename, { type: 'application/pdf' });
      const tipo = getTipoIngreso(data);

      closeModal(shareModal);
      closeModal(previewModal);

      if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
        await navigator.share({
          title: `GUÍA DE INGRESO DE ${tipo} - BICRIM SAN JAVIER`,
          text: `GUÍA DE INGRESO DE ${tipo}: ${cleanVal(data.nombresApellidos) || 'DOCUMENTO OFICIAL'}`,
          files: [pdfFile]
        });
        showToast('PDF enviado');
      } else {
        // Fallback en navegadores de escritorio sin Web Share de archivos
        downloadBlob(pdfBlob, filename);
        showToast('PDF descargado. Adjúntalo en WhatsApp.', 3800);
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      showToast('Error al compartir PDF. Usa Descargar PDF.');
    }
  }

  async function shareOfficialImage() {
    try {
      showToast('Generando imagen oficial...');
      const data = getFormData();
      if (hasMeaningfulData(data)) {
        saveCurrentToHistory({ silent: true });
      }
      const canvas = await renderOfficialDocumentCanvas(data);
      const filename = buildPdfFileName(data).replace(/\.pdf$/i, '.png');
      const pngBlob = await new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG error'))), 'image/png');
      });
      const pngFile = new File([pngBlob], filename, { type: 'image/png' });
      const tipo = getTipoIngreso(data);

      closeModal(shareModal);
      if (navigator.canShare && navigator.canShare({ files: [pngFile] })) {
        await navigator.share({
          title: `GUÍA DE INGRESO DE ${tipo} - BICRIM SAN JAVIER`,
          text: `GUÍA DE INGRESO DE ${tipo}: ${cleanVal(data.nombresApellidos) || 'DOCUMENTO OFICIAL'}`,
          files: [pngFile]
        });
        showToast('Imagen compartida');
      } else {
        downloadBlob(pngBlob, filename);
        showToast('Imagen guardada. Adjúntala en WhatsApp desde tu galería.', 3600);
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      showToast('No se pudo compartir la imagen.');
    }
  }

  async function downloadOfficialPdf() {
    try {
      showToast('Generando archivo PDF...');
      const data = getFormData();
      if (hasMeaningfulData(data)) {
        saveCurrentToHistory({ silent: true });
      }
      const pdfBlob = await buildVectorPdfBlob(data);
      downloadBlob(pdfBlob, buildPdfFileName(data));
      closeModal(shareModal);
      showToast('PDF oficial descargado');
    } catch (_) {
      showToast('Error al generar el PDF');
    }
  }

  function sendWhatsAppText() {
    const data = getFormData();
    if (hasMeaningfulData(data)) {
      saveCurrentToHistory({ silent: true });
    }
    const text = buildWhatsAppText(data);
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    closeModal(shareModal);
    closeModal(previewModal);
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  }

  async function copyWhatsAppText() {
    const data = getFormData();
    const text = buildWhatsAppText(data);
    try {
      await navigator.clipboard.writeText(text);
      closeModal(shareModal);
      showToast('Texto copiado en MAYÚSCULAS');
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      closeModal(shareModal);
      showToast('Texto copiado en MAYÚSCULAS');
    }
  }

  function printAsPdf() {
    const data = getFormData();
    renderPrintDocument(data);
    closeModal(shareModal);
    setTimeout(() => window.print(), 120);
  }

  async function openPreview() {
    const data = getFormData();
    previewTextContent.textContent = buildWhatsAppText(data);
    openModal(previewModal);

    const canvas = await renderOfficialDocumentCanvas(data);
    previewCanvasImg.src = canvas.toDataURL('image/png');
  }

  // ==================== MODALES Y PESTAÑAS ====================
  function openModal(modal) {
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeModal(modal) {
    modal.classList.add('hidden');
    const anyOpen = [shareModal, previewModal, historyModal, actaSigModal, actaOverlay]
      .filter(Boolean)
      .some((m) => !m.classList.contains('hidden'));
    if (!anyOpen) {
      document.body.style.overflow = '';
    }
  }

  function initModals() {
    document.querySelectorAll('[data-close-modal]').forEach((el) => {
      el.addEventListener('click', () => {
        const targetId = el.getAttribute('data-close-modal');
        const modal = document.getElementById(targetId);
        if (modal) closeModal(modal);
      });
    });

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-tab');
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');

        document.getElementById('previewDocPane').classList.toggle('active', tab === 'doc');
        document.getElementById('previewTextPane').classList.toggle('active', tab === 'text');
      });
    });
  }

  // ==================== PWA: SERVICE WORKER E INSTALACIÓN ====================
  function generateAppleTouchIcon() {
    try {
      const c = document.createElement('canvas');
      c.width = 180;
      c.height = 180;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0b1f3a';
      ctx.fillRect(0, 0, 180, 180);
      ctx.strokeStyle = '#c8a24a';
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, 160, 160);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 44px Arial, Helvetica, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PDI', 90, 76);
      ctx.fillStyle = '#dfc06f';
      ctx.font = 'bold 20px Arial, Helvetica, sans-serif';
      ctx.fillText('SAN JAVIER', 90, 118);
      const link = document.getElementById('appleTouchIcon');
      if (link) link.href = c.toDataURL('image/png');
    } catch (_) {}
  }

  function initPwa() {
    generateAppleTouchIcon();

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      btnInstall.classList.remove('hidden');
    });

    btnInstall.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') {
        showToast('Aplicación instalada en tu celular');
      }
      deferredInstallPrompt = null;
      btnInstall.classList.add('hidden');
    });

    window.addEventListener('appinstalled', () => {
      btnInstall.classList.add('hidden');
      showToast('App instalada correctamente');
    });
  }

  // ==================== EVENTOS PRINCIPALES ====================
  function bindEvents() {
    btnNow.addEventListener('click', () => {
      setCurrentDateTime(true);
      showToast('Fecha y hora actual aplicadas');
    });

    btnSaveHistory.addEventListener('click', () => {
      saveCurrentToHistory();
    });

    btnSaveFromHistory.addEventListener('click', () => {
      const rec = saveCurrentToHistory();
      if (rec) renderHistoryList();
    });

    btnHistory.addEventListener('click', () => {
      renderHistoryList();
      openModal(historyModal);
    });

    historyList.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');
      const id = btn.getAttribute('data-id');
      if (action === 'load') loadHistoryRecord(id);
      else if (action === 'acta') openHistoryRecordActa(id);
      else if (action === 'wa') shareHistoryRecordWa(id);
      else if (action === 'pdf') shareHistoryRecordPdf(id);
      else if (action === 'delete') deleteHistoryRecord(id);
    });

    btnClear.addEventListener('click', () => {
      const ok = window.confirm('¿Deseas limpiar todos los campos y la firma para iniciar una nueva guía?');
      if (!ok) return;
      activeRecordId = null;
      form.reset();
      tipoIngresoEl.value = 'DETENIDO';
      syncTipoIngresoUI();
      syncProntuarioUI(false);
      syncAsetecUI(false);
      clearSignature();
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (_) {}
      setCurrentDateTime(true);
      showToast('Nueva guía lista');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    btnClearSig.addEventListener('click', () => {
      clearSignature();
      showToast('Firma borrada');
    });

    btnPreview.addEventListener('click', openPreview);
    if (btnActaDerechos) btnActaDerechos.addEventListener('click', () => openActaDerechos());
    btnWhatsAppMenu.addEventListener('click', () => openModal(shareModal));
    btnPreviewWa.addEventListener('click', () => openModal(shareModal));

    btnSharePdfModal.addEventListener('click', () => sharePdfToWhatsApp());
    btnShareImage.addEventListener('click', shareOfficialImage);
    btnDownloadPdf.addEventListener('click', downloadOfficialPdf);
    btnSendWaText.addEventListener('click', sendWhatsAppText);
    btnCopyText.addEventListener('click', copyWhatsAppText);
    btnPrintPdf.addEventListener('click', printAsPdf);

    window.addEventListener('beforeprint', () => {
      if (actaOverlay && !actaOverlay.classList.contains('hidden')) {
        document.body.classList.add('printing-acta');
      } else {
        document.body.classList.remove('printing-acta');
        renderPrintDocument(getFormData());
      }
    });
  }

  // ==================== INICIALIZACIÓN ====================
  initSignaturePad();
  bindUppercaseAndSave();
  loadFormFromStorage();
  syncHistoryToActaBridge(getHistory());
  updateHistoryBadge();
  initModals();
  initActaInteractions();
  bindEvents();
  initPwa();
})();
