import XLSX from 'xlsx';

function revokePreviewBlobUrl(vm) {
    if (vm._previewBlobUrl) {
        URL.revokeObjectURL(vm._previewBlobUrl);
        vm._previewBlobUrl = null;
    }
}

function decodeBase64Payload(base64Data, mimeType) {
    try {
        const binary = atob(base64Data.replace(/\s+/g, ''));
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return { mimeType, bytes };
    } catch (error) {
        console.error('Error decoding base64 document:', error);
        return null;
    }
}

function decodeDataUrl(fileUrl) {
    if (typeof fileUrl !== 'string') {
        return null;
    }
    const trimmed = fileUrl.trim();
    if (!trimmed) {
        return null;
    }
    if (trimmed.startsWith('data:')) {
        const commaIndex = trimmed.indexOf(',');
        if (commaIndex === -1) {
            return null;
        }
        const header = trimmed.substring(5, commaIndex);
        if (!header.toLowerCase().includes(';base64')) {
            return null;
        }
        const mimeType = header.split(';')[0] || 'application/octet-stream';
        return decodeBase64Payload(trimmed.substring(commaIndex + 1), mimeType);
    }
    if (!/^(https?:|blob:|\/)/i.test(trimmed)) {
        return decodeBase64Payload(trimmed, 'application/octet-stream');
    }
    return null;
}

function buildPreviewUrl(vm, fileUrl, overrideMimeType) {
    if (!fileUrl) {
        return null;
    }
    const decoded = decodeDataUrl(fileUrl);
    if (decoded) {
        revokePreviewBlobUrl(vm);
        const blobType = overrideMimeType || decoded.mimeType || 'application/octet-stream';
        vm._previewBlobUrl = URL.createObjectURL(new Blob([decoded.bytes], { type: blobType }));
        return vm._previewBlobUrl;
    }
    if (typeof fileUrl === 'string' && fileUrl.trim().startsWith('data:')) {
        return null;
    }
    return fileUrl;
}

function renderExcelFromBuffer(buffer, excelDiv) {
    const workbook = XLSX.read(buffer, { type: 'array' });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
        excelDiv.innerHTML = '<p>Sheet Excel kosong.</p>';
        return;
    }
    const worksheet = workbook.Sheets[sheetName];
    const html = XLSX.utils.sheet_to_html(worksheet);
    excelDiv.innerHTML = html.replace('<table', '<table class="table table-bordered table-striped table-condensed"');
}

function updatePreviewSize(vm) {
    const modalDialog = document.querySelector('#pdfPreviewModal .modal-dialog');
    const embed = document.getElementById('pdfEmbed');
    const excelDiv = document.getElementById('excelTable');
    const imagePreview = document.getElementById('imagePreview');

    if (modalDialog) {
        modalDialog.style.width = `${vm.previewWidth}%`;
        modalDialog.style.maxWidth = `${vm.previewWidth}%`;
    }
    if (embed) {
        embed.style.height = `${vm.previewHeight}px`;
    }
    if (excelDiv) {
        excelDiv.style.maxHeight = `${vm.previewHeight}px`;
    }
    if (imagePreview) {
        imagePreview.style.maxHeight = `${vm.previewHeight}px`;
    }
}

function initResizable(vm) {
    const modal = document.getElementById('pdfPreviewModal');
    if (!modal || modal._resizeInitialized) return;
    modal._resizeInitialized = true;

    const handleResize = (e) => {
        if (!vm.isResizing) return;

        const deltaX = e.clientX - vm.startX;
        const deltaY = e.clientY - vm.startY;

        if (vm.resizeDirection.includes('e')) {
            const widthPercent = Math.max(30, Math.min(100, ((vm.startWidth + deltaX) / window.innerWidth) * 100));
            vm.previewWidth = Math.round(widthPercent);
        }
        if (vm.resizeDirection.includes('w')) {
            const widthPercent = Math.max(30, Math.min(100, ((vm.startWidth - deltaX) / window.innerWidth) * 100));
            vm.previewWidth = Math.round(widthPercent);
        }
        if (vm.resizeDirection.includes('s')) {
            vm.previewHeight = Math.max(300, Math.min(1000, Math.round(vm.startHeight + deltaY)));
        }
        if (vm.resizeDirection.includes('n')) {
            vm.previewHeight = Math.max(300, Math.min(1000, Math.round(vm.startHeight - deltaY)));
        }

        updatePreviewSize(vm);
    };

    const stopResize = () => {
        if (!vm.isResizing) return;
        vm.isResizing = false;
        vm.resizeDirection = null;

        const modalDialog = document.querySelector('#pdfPreviewModal .modal-dialog');
        if (modalDialog) {
            modalDialog.style.transition = '';
        }

        document.removeEventListener('mousemove', handleResize);
        document.removeEventListener('mouseup', stopResize);
    };

    const handles = modal.querySelectorAll('.resize-handle');
    handles.forEach(handle => {
        handle.addEventListener('mousedown', (e) => {
            e.preventDefault();
            vm.isResizing = true;
            vm.resizeDirection = handle.dataset.direction;
            vm.startX = e.clientX;
            vm.startY = e.clientY;

            const modalDialog = modal.querySelector('.modal-dialog');
            const rect = modalDialog.getBoundingClientRect();
            vm.startWidth = rect.width;
            vm.startHeight = vm.previewHeight;

            document.addEventListener('mousemove', handleResize);
            document.addEventListener('mouseup', stopResize);

            modalDialog.style.transition = 'none';
        });
    });
}

function openPreviewModal(vm, elements, title, activeMode) {
    const { embed, excelDiv, imagePreview, modalLabel } = elements;
    modalLabel.innerText = title;
    embed.style.display = activeMode === 'pdf' ? 'block' : 'none';
    excelDiv.style.display = activeMode === 'excel' ? 'block' : 'none';
    imagePreview.style.display = activeMode === 'image' ? 'block' : 'none';

    updatePreviewSize(vm);
    $('#pdfPreviewModal')
        .off('hidden.bs.modal.docPreview')
        .on('hidden.bs.modal.docPreview', () => {
            embed.removeAttribute('src');
            imagePreview.removeAttribute('src');
            revokePreviewBlobUrl(vm);
        })
        .modal('show');
    setTimeout(() => initResizable(vm), 100);
}

/**
 * Initializes document arrays and preview dimensions on a DataForm view-model.
 */
export function initDocumentState(vm) {
    vm.previewWidth = vm.previewWidth || 60;
    vm.previewHeight = vm.previewHeight || 600;
    if (vm.data) {
        vm.data.DocumentsFile = vm.data.DocumentsFile || [];
        vm.data.DocumentsFileName = vm.data.DocumentsFileName || [];
        vm.documentsPathTemp = [].concat(vm.data.DocumentsPath || []);
    }
}

/**
 * Triggers a browser download for the uploaded document at the given index.
 */
export function downloadDocumentFile(vm, index) {
    const linkSource = vm.data && vm.data.DocumentsFile && vm.data.DocumentsFile[index];
    const fileName = (vm.data && vm.data.DocumentsFileName && vm.data.DocumentsFileName[index]) || 'document';
    if (!linkSource || (typeof linkSource === 'string' && linkSource.trim() === '')) {
        alert('File dokumen tidak tersedia.');
        return;
    }
    const downloadLink = document.createElement('a');
    downloadLink.href = linkSource;
    downloadLink.download = fileName;
    downloadLink.click();
}

/**
 * Opens the preview modal for PDF, Excel, or image documents at the given index.
 */
export function previewDocumentFile(vm, index) {
    const rawFileUrl = vm.data && vm.data.DocumentsFile && vm.data.DocumentsFile[index];
    const fileName = (vm.data && vm.data.DocumentsFileName && vm.data.DocumentsFileName[index]) || '';
    const embed = document.getElementById('pdfEmbed');
    const excelDiv = document.getElementById('excelTable');
    const imagePreview = document.getElementById('imagePreview');
    const modalLabel = document.getElementById('previewModalLabel');

    if (!embed || !excelDiv || !imagePreview || !modalLabel) {
        return;
    }

    if (!rawFileUrl || (typeof rawFileUrl === 'string' && rawFileUrl.trim() === '')) {
        embed.removeAttribute('src');
        imagePreview.removeAttribute('src');
        revokePreviewBlobUrl(vm);
        alert('File dokumen tidak tersedia untuk preview.');
        return;
    }

    const elements = { embed, excelDiv, imagePreview, modalLabel };
    const lowerFileName = fileName.toLowerCase();

    if (lowerFileName.endsWith('.pdf')) {
        const previewUrl = buildPreviewUrl(vm, rawFileUrl, 'application/pdf');
        if (!previewUrl) {
            alert('Format file PDF tidak valid.');
            return;
        }
        imagePreview.removeAttribute('src');
        embed.src = previewUrl;
        openPreviewModal(vm, elements, 'Preview PDF', 'pdf');
        return;
    }

    if (lowerFileName.endsWith('.xlsx') || lowerFileName.endsWith('.xls')) {
        embed.removeAttribute('src');
        imagePreview.removeAttribute('src');
        revokePreviewBlobUrl(vm);
        excelDiv.innerHTML = '<p>Loading Excel...</p>';
        openPreviewModal(vm, elements, 'Preview Excel', 'excel');

        const decoded = decodeDataUrl(rawFileUrl);
        if (decoded) {
            try {
                renderExcelFromBuffer(decoded.bytes, excelDiv);
            } catch (error) {
                excelDiv.innerHTML = '<p>Error loading Excel file.</p>';
                console.error('Error parsing Excel:', error);
            }
            return;
        }

        fetch(rawFileUrl)
            .then(response => response.arrayBuffer())
            .then(data => renderExcelFromBuffer(data, excelDiv))
            .catch(error => {
                excelDiv.innerHTML = '<p>Error loading Excel file.</p>';
                console.error('Error fetching or parsing Excel:', error);
            });
        return;
    }

    const imageMimeByExt = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.gif': 'image/gif',
        '.bmp': 'image/bmp',
        '.webp': 'image/webp'
    };
    const matchedExt = Object.keys(imageMimeByExt).find(ext => lowerFileName.endsWith(ext));
    if (matchedExt) {
        const previewUrl = buildPreviewUrl(vm, rawFileUrl, imageMimeByExt[matchedExt]);
        if (!previewUrl) {
            alert('Format file gambar tidak valid.');
            return;
        }
        embed.removeAttribute('src');
        imagePreview.src = previewUrl;
        openPreviewModal(vm, elements, 'Preview Image', 'image');
        return;
    }

    alert('Preview not supported for this file type.');
}
