// Global state
let videoFile = null;
let videoElement = null;
let trimStart = 0;
let trimEnd = 0;
let textOverlays = [];
let currentFilter = 'none';

// Initialize
document.getElementById('videoInput').addEventListener('change', handleVideoUpload);

function handleVideoUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    videoFile = file;
    const url = URL.createObjectURL(file);
    
    videoElement = document.getElementById('videoPreview');
    videoElement.src = url;
    
    videoElement.onloadedmetadata = () => {
        trimEnd = videoElement.duration;
        updateTimeline();
        showEditor();
    };
}

function showEditor() {
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('editorSection').classList.remove('hidden');
}

function updateTimeline() {
    const startTimeEl = document.getElementById('startTime');
    const endTimeEl = document.getElementById('endTime');
    
    startTimeEl.textContent = formatTime(trimStart);
    endTimeEl.textContent = formatTime(trimEnd);
}

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// Trim handles
let isDragging = false;
let dragHandle = null;

document.getElementById('trimLeft').addEventListener('mousedown', (e) => {
    isDragging = true;
    dragHandle = 'left';
});

document.getElementById('trimRight').addEventListener('mousedown', (e) => {
    isDragging = true;
    dragHandle = 'right';
});

document.addEventListener('mousemove', (e) => {
    if (!isDragging || !videoElement) return;
    
    const timeline = document.querySelector('.timeline');
    const rect = timeline.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, x / rect.width));
    const time = percentage * videoElement.duration;
    
    if (dragHandle === 'left') {
        trimStart = Math.min(time, trimEnd - 0.5);
    } else {
        trimEnd = Math.max(time, trimStart + 0.5);
    }
    
    updateTimeline();
    updateTrimHandles();
});

document.addEventListener('mouseup', () => {
    isDragging = false;
    dragHandle = null;
});

function updateTrimHandles() {
    if (!videoElement) return;
    
    const leftPercentage = (trimStart / videoElement.duration) * 100;
    const rightPercentage = (trimEnd / videoElement.duration) * 100;
    
    document.getElementById('trimLeft').style.left = leftPercentage + '%';
    document.getElementById('trimRight').style.left = rightPercentage + '%';
}

// Text overlay
function addText() {
    const text = document.getElementById('textInput').value;
    if (!text) {
        alert('Please enter some text!');
        return;
    }
    
    textOverlays.push({
        text: text,
        time: videoElement.currentTime,
        duration: 3
    });
    
    document.getElementById('textInput').value = '';
    alert(`Text "${text}" added at ${formatTime(videoElement.currentTime)}`);
}

// Filters
function applyFilter() {
    const filter = document.getElementById('filterSelect').value;
    currentFilter = filter;
    
    const video = document.getElementById('videoPreview');
    
    switch(filter) {
        case 'grayscale':
            video.style.filter = 'grayscale(100%)';
            break;
        case 'sepia':
            video.style.filter = 'sepia(100%)';
            break;
        case 'blur':
            video.style.filter = 'blur(3px)';
            break;
        case 'brightness':
            video.style.filter = 'brightness(150%)';
            break;
        case 'contrast':
            video.style.filter = 'contrast(150%)';
            break;
        default:
            video.style.filter = 'none';
    }
}

// Export video
async function exportVideo() {
    if (!videoElement) return;
    
    const exportBtn = event.target;
    exportBtn.disabled = true;
    exportBtn.textContent = '⏳ Processing...';
    
    try {
        // Create canvas for processing
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = videoElement.videoWidth;
        canvas.height = videoElement.videoHeight;
        
        // Setup MediaRecorder
        const stream = canvas.captureStream(30);
        const mediaRecorder = new MediaRecorder(stream, {
            mimeType: 'video/webm;codecs=vp9',
            videoBitsPerSecond: 5000000
        });
        
        const chunks = [];
        mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
        
        mediaRecorder.onstop = () => {
            const blob = new Blob(chunks, { type: 'video/webm' });
            const url = URL.createObjectURL(blob);
            
            const a = document.createElement('a');
            a.href = url;
            a.download = `videolab-${Date.now()}.webm`;
            a.click();
            
            exportBtn.disabled = false;
            exportBtn.textContent = '💾 Export Video';
            alert('✅ Video exported successfully!');
        };
        
        // Start recording
        mediaRecorder.start();
        videoElement.currentTime = trimStart;
        
        // Process video frame by frame
        const processFrame = () => {
            if (videoElement.currentTime >= trimEnd) {
                mediaRecorder.stop();
                return;
            }
            
            // Draw video frame
            ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);
            
            // Apply filter
            if (currentFilter !== 'none') {
                ctx.filter = getCanvasFilter(currentFilter);
                ctx.drawImage(canvas, 0, 0);
                ctx.filter = 'none';
            }
            
            // Draw text overlays
            textOverlays.forEach(overlay => {
                const time = videoElement.currentTime;
                if (time >= overlay.time && time <= overlay.time + overlay.duration) {
                    ctx.font = 'bold 48px Arial';
                    ctx.fillStyle = 'white';
                    ctx.strokeStyle = 'black';
                    ctx.lineWidth = 3;
                    ctx.textAlign = 'center';
                    ctx.strokeText(overlay.text, canvas.width / 2, canvas.height - 100);
                    ctx.fillText(overlay.text, canvas.width / 2, canvas.height - 100);
                }
            });
            
            requestAnimationFrame(processFrame);
        };
        
        videoElement.play();
        processFrame();
        
    } catch (error) {
        console.error('Export error:', error);
        alert('❌ Export failed: ' + error.message);
        exportBtn.disabled = false;
        exportBtn.textContent = '💾 Export Video';
    }
}

function getCanvasFilter(filter) {
    switch(filter) {
        case 'grayscale': return 'grayscale(100%)';
        case 'sepia': return 'sepia(100%)';
        case 'blur': return 'blur(3px)';
        case 'brightness': return 'brightness(150%)';
        case 'contrast': return 'contrast(150%)';
        default: return 'none';
    }
}

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (!videoElement) return;
    
    switch(e.key) {
        case ' ':
            e.preventDefault();
            videoElement.paused ? videoElement.play() : videoElement.pause();
            break;
        case 'ArrowLeft':
            videoElement.currentTime = Math.max(0, videoElement.currentTime - 5);
            break;
        case 'ArrowRight':
            videoElement.currentTime = Math.min(videoElement.duration, videoElement.currentTime + 5);
            break;
    }
});
