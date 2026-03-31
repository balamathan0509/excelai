/**
 * ExcelAI – File Upload Handler
 * Drag & drop and file picker with progress simulation.
 */

const Upload = (() => {
    const dropzone = document.getElementById('dropzone');
    const fileInput = document.getElementById('fileInput');
    const dropzoneInner = dropzone.querySelector('.dropzone-inner');
    const uploadProgress = document.getElementById('uploadProgress');
    const progressFill = document.getElementById('progressFill');
    const uploadStatusText = document.getElementById('uploadStatusText');

    function init() {
        // Click to browse
        dropzoneInner.addEventListener('click', () => fileInput.click());

        // File selected via picker
        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length) {
                handleFile(e.target.files[0]);
            }
        });

        // Drag events
        dropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropzone.classList.add('drag-over');
        });

        dropzone.addEventListener('dragleave', (e) => {
            e.preventDefault();
            dropzone.classList.remove('drag-over');
        });

        dropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropzone.classList.remove('drag-over');
            if (e.dataTransfer.files.length) {
                handleFile(e.dataTransfer.files[0]);
            }
        });
    }

    async function handleFile(file) {
        // Validate type
        const ext = file.name.split('.').pop().toLowerCase();
        if (!['csv', 'xlsx'].includes(ext)) {
            App.toast('Unsupported file type. Please upload .csv or .xlsx', 'error');
            return;
        }

        // Validate size
        if (file.size > 5 * 1024 * 1024) {
            App.toast(`File too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Maximum is 5MB.`, 'error');
            return;
        }

        // Show progress
        dropzoneInner.classList.add('hidden');
        uploadProgress.classList.remove('hidden');
        progressFill.style.width = '0%';
        uploadStatusText.textContent = 'Uploading...';

        // Simulate progress
        let progress = 0;
        const progressInterval = setInterval(() => {
            progress += Math.random() * 15;
            if (progress > 85) progress = 85;
            progressFill.style.width = `${progress}%`;
        }, 200);

        try {
            const result = await API.upload(file);

            clearInterval(progressInterval);
            progressFill.style.width = '100%';
            uploadStatusText.textContent = 'Processing...';

            // Short delay to show 100%
            await new Promise(r => setTimeout(r, 400));

            // Reset dropzone
            dropzoneInner.classList.remove('hidden');
            uploadProgress.classList.add('hidden');

            // Notify app
            App.onFileUploaded(result, file.name);
            App.toast(`${file.name} uploaded successfully!`, 'success');

        } catch (err) {
            clearInterval(progressInterval);
            dropzoneInner.classList.remove('hidden');
            uploadProgress.classList.add('hidden');
            App.toast(err.message, 'error');
        }

        // Reset input so same file can be re-uploaded
        fileInput.value = '';
    }

    return { init };
})();
