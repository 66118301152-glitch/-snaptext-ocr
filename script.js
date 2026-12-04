
// ============================================
// SNAPTEXT OCR
// Thai + English Image Text Recognition
// ============================================

// DOM ELEMENTS
const fileInput = document.getElementById("fileInput");
const chooseBtn = document.getElementById("chooseBtn");
const dropZone = document.getElementById("dropZone");
const previewArea = document.getElementById("previewArea");
const previewImage = document.getElementById("previewImage");
const fileInfo = document.getElementById("fileInfo");
const removeImage = document.getElementById("removeImage");

const extractBtn = document.getElementById("extractBtn");
const languageSelect = document.getElementById("languageSelect");

const progressArea = document.getElementById("progressArea");
const progressStatus = document.getElementById("progressStatus");
const progressPercent = document.getElementById("progressPercent");
const progressFill = document.getElementById("progressFill");

const resultText = document.getElementById("resultText");
const resultStatus = document.getElementById("resultStatus");
const confidence = document.getElementById("confidence");
const resultDot = document.querySelector(".result-dot");

const wordCount = document.getElementById("wordCount");
const lineCount = document.getElementById("lineCount");

const copyBtn = document.getElementById("copyBtn");
const downloadBtn = document.getElementById("downloadBtn");
const clearBtn = document.getElementById("clearBtn");

const toast = document.getElementById("toast");

// ============================================
// STATE
// ============================================

let selectedFile = null;
let imageURL = null;
let ocrWorker = null;
let workerLanguage = null;
let isProcessing = false;
let workerPromise = null;
let toastTimer = null;

// ============================================
// TOAST MESSAGE
// ============================================

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

// ============================================
// FILE VALIDATION
// ============================================

function validateFile(file) {
  if (!file) return false;

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(file.type)) {
    showToast("กรุณาเลือกไฟล์ JPG, PNG หรือ WEBP");
    return false;
  }

  const maxSize = 15 * 1024 * 1024;

  if (file.size > maxSize) {
    showToast("รูปภาพต้องมีขนาดไม่เกิน 15 MB");
    return false;
  }

  return true;
}

// ============================================
// IMAGE UPLOAD
// ============================================

function handleFile(file) {
  if (isProcessing) {
    showToast("กรุณารอให้ระบบอ่านภาพเสร็จก่อน");
    return;
  }

  if (!validateFile(file)) return;

  selectedFile = file;

  if (imageURL) {
    URL.revokeObjectURL(imageURL);
  }

  imageURL = URL.createObjectURL(file);

  previewImage.src = imageURL;
  previewArea.classList.remove("hidden");
  dropZone.classList.add("hidden");

  fileInfo.textContent =
    `${file.name} · ${(file.size / 1024).toFixed(1)} KB`;

  extractBtn.disabled = false;

  resultText.value = "";
  confidence.classList.add("hidden");

  resultStatus.textContent = "Image ready for OCR";
  resultDot.classList.remove("success");

  updateCounts();
  showToast("อัปโหลดรูปภาพสำเร็จ");
}

chooseBtn.addEventListener("click", () => {
  fileInput.click();
});

dropZone.addEventListener("click", event => {
  if (event.target.closest("button")) return;
  fileInput.click();
});

dropZone.addEventListener("keydown", event => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    fileInput.click();
  }
});

fileInput.addEventListener("change", event => {
  const file = event.target.files[0];

  if (file) handleFile(file);

  fileInput.value = "";
});

// Drag and Drop
["dragenter", "dragover"].forEach(type => {
  dropZone.addEventListener(type, event => {
    event.preventDefault();
    dropZone.classList.add("dragover");
  });
});

["dragleave", "drop"].forEach(type => {
  dropZone.addEventListener(type, event => {
    event.preventDefault();
    dropZone.classList.remove("dragover");
  });
});

dropZone.addEventListener("drop", event => {
  const file = event.dataTransfer.files[0];

  if (file) handleFile(file);
});

// ============================================
// REMOVE IMAGE
// ============================================

function clearImage() {
  if (isProcessing) return;

  selectedFile = null;

  if (imageURL) {
    URL.revokeObjectURL(imageURL);
    imageURL = null;
  }

  previewImage.removeAttribute("src");

  previewArea.classList.add("hidden");
  dropZone.classList.remove("hidden");

  extractBtn.disabled = true;

  resultStatus.textContent = "Waiting for image...";
  resultDot.classList.remove("success");

  confidence.classList.add("hidden");
}

removeImage.addEventListener("click", clearImage);

// ============================================
// LANGUAGE SETTINGS
// ============================================

function getLanguages() {
  const value = languageSelect.value;

  if (value === "both") {
    return ["tha", "eng"];
  }

  return [value];
}

function getLanguageKey() {
  return languageSelect.value;
}

// ============================================
// CREATE OCR WORKER
// ============================================

async function getOCRWorker() {
  const language = getLanguageKey();

  if (ocrWorker && workerLanguage === language) {
    return ocrWorker;
  }

  if (workerPromise) {
    await workerPromise;
  }

  if (ocrWorker) {
    await ocrWorker.terminate();
    ocrWorker = null;
  }

  progressStatus.textContent =
    "Loading Thai and English language data...";

  workerPromise = Tesseract.createWorker(
    getLanguages(),
    1,
    {
      logger: message => {
        if (message.status) {
          const labels = {
            "loading tesseract core": "Loading OCR Engine...",
            "initializing tesseract": "Initializing...",
            "loading language traineddata": "Loading language data...",
            "initializing api": "Preparing recognition...",
            "recognizing text": "Reading your image..."
          };

          progressStatus.textContent =
            labels[message.status] || message.status;
        }

        if (typeof message.progress === "number") {
          const percent = Math.round(
            message.progress * 100
          );

          progressFill.style.width = `${percent}%`;
          progressPercent.textContent = `${percent}%`;
        }
      }
    }
  );

  try {
    ocrWorker = await workerPromise;
    workerLanguage = language;
    return ocrWorker;
  } finally {
    workerPromise = null;
  }
}

// ============================================
// EXTRACT TEXT
// ============================================

async function extractText() {
  if (!selectedFile || isProcessing) return;

  isProcessing = true;

  extractBtn.disabled = true;
  removeImage.disabled = true;
  languageSelect.disabled = true;

  progressArea.classList.remove("hidden");

  progressFill.style.width = "0%";
  progressPercent.textContent = "0%";

  resultStatus.textContent = "Processing image...";
  resultDot.classList.remove("success");
  confidence.classList.add("hidden");

  try {
    const worker = await getOCRWorker();

    progressStatus.textContent = "Reading text from image...";

    const result = await worker.recognize(selectedFile);

    const text = result.data.text.trim();

    resultText.value = text;

    if (!text) {
      resultStatus.textContent = "No text detected";
      showToast("ไม่พบข้อความในรูปภาพ");
    } else {
      resultStatus.textContent = "Recognition completed";
      resultDot.classList.add("success");

      const score = Math.round(result.data.confidence);

      confidence.textContent = `Confidence: ${score}%`;
      confidence.classList.remove("hidden");

      showToast("ถอดข้อความสำเร็จ!");
    }

    progressFill.style.width = "100%";
    progressPercent.textContent = "100%";

    updateCounts();

  } catch (error) {
    console.error("OCR Error:", error);

    resultStatus.textContent = "Recognition failed";

    showToast(
      "เกิดข้อผิดพลาดในการอ่านภาพ กรุณาลองใหม่"
    );

  } finally {
    isProcessing = false;

    extractBtn.disabled = !selectedFile;
    removeImage.disabled = false;
    languageSelect.disabled = false;

    setTimeout(() => {
      progressArea.classList.add("hidden");
    }, 1200);
  }
}

extractBtn.addEventListener("click", extractText);

// ============================================
// TEXT COUNTER
// ============================================

function updateCounts() {
  const text = resultText.value;

  const characters = [...text].length;

  const lines = text
    ? text.split(/\r\n|\r|\n/).length
    : 0;

  wordCount.textContent = `${characters.toLocaleString()} characters`;
  lineCount.textContent = `${lines.toLocaleString()} lines`;
}

resultText.addEventListener("input", updateCounts);

// ============================================
// COPY TEXT
// ============================================

copyBtn.addEventListener("click", async () => {
  const text = resultText.value;

  if (!text.trim()) {
    showToast("ยังไม่มีข้อความให้คัดลอก");
    return;
  }

  try {
    await navigator.clipboard.writeText(text);
    showToast("คัดลอกข้อความแล้ว!");
  } catch (error) {
    resultText.focus();
    resultText.select();

    const copied = document.execCommand("copy");

    showToast(
      copied ? "คัดลอกข้อความแล้ว!" : "ไม่สามารถคัดลอกได้"
    );
  }
});

// ============================================
// DOWNLOAD TXT
// ============================================

downloadBtn.addEventListener("click", () => {
  const text = resultText.value;

  if (!text.trim()) {
    showToast("ยังไม่มีข้อความให้ดาวน์โหลด");
    return;
  }

  const blob = new Blob(
    ["\uFEFF" + text],
    { type: "text/plain;charset=utf-8" }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = "SnapText-Extracted-Text.txt";

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);

  showToast("ดาวน์โหลดไฟล์ TXT สำเร็จ");
});

// ============================================
// CLEAR ALL
// ============================================

clearBtn.addEventListener("click", () => {
  if (isProcessing) {
    showToast("กรุณารอให้ระบบประมวลผลเสร็จก่อน");
    return;
  }

  resultText.value = "";

  clearImage();

  progressArea.classList.add("hidden");
  progressFill.style.width = "0%";
  progressPercent.textContent = "0%";

  confidence.classList.add("hidden");

  updateCounts();

  showToast("ล้างข้อมูลเรียบร้อย");
});

// ============================================
// INITIALIZE
// ============================================

updateCounts();

console.log("SnapText OCR initialized successfully.");
