"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.googleVideoQueue = void 0;
class GoogleVideoGenerationQueue {
    maxConcurrentJobs = Number(process.env.GOOGLE_VIDEO_MAX_CONCURRENT) || 1;
    queueCapacity = Number(process.env.GOOGLE_VIDEO_QUEUE_CAPACITY) || 10;
    activeCount = 0;
    waiting = [];
    activeArticleKeys = new Set();
    recentJobs = [];
    jobCounter = 0;
    lastRequest = {
        status: 'NONE',
        timestamp: '',
        model: '',
        apiType: '',
        apiEndpoint: '',
    };
    setConfig(maxConcurrent, capacity) {
        if (maxConcurrent && maxConcurrent >= 1)
            this.maxConcurrentJobs = maxConcurrent;
        if (capacity && capacity >= 1)
            this.queueCapacity = capacity;
    }
    getStatus() {
        return {
            activeJobs: this.activeCount,
            maxConcurrentJobs: this.maxConcurrentJobs,
            queuedJobs: this.waiting.length,
            queueCapacity: this.queueCapacity,
            lastRequest: this.lastRequest,
            recentJobs: this.recentJobs.slice(0, 20),
        };
    }
    nextJobId() {
        this.jobCounter += 1;
        const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        return `BNV-${d}-${String(this.jobCounter).padStart(3, '0')}`;
    }
    recordJob(job) {
        const idx = this.recentJobs.findIndex((j) => j.jobId === job.jobId);
        if (idx >= 0) {
            this.recentJobs[idx] = job;
        }
        else {
            this.recentJobs.unshift(job);
            if (this.recentJobs.length > 50)
                this.recentJobs.pop();
        }
    }
    recordLastRequest(diag) {
        this.lastRequest = diag;
    }
    async enqueue(articleKey, task) {
        if (articleKey && this.activeArticleKeys.has(articleKey)) {
            throw new Error(`DUPLICATE_JOB: Generation already in progress for ${articleKey}`);
        }
        if (this.waiting.length >= this.queueCapacity) {
            throw new Error(`QUEUE_FULL: BN News Video Generation Queue capacity (${this.queueCapacity}) reached.`);
        }
        if (articleKey)
            this.activeArticleKeys.add(articleKey);
        if (this.activeCount >= this.maxConcurrentJobs) {
            await new Promise((resolve) => this.waiting.push(resolve));
        }
        this.activeCount += 1;
        try {
            return await task();
        }
        finally {
            this.activeCount = Math.max(0, this.activeCount - 1);
            if (articleKey)
                this.activeArticleKeys.delete(articleKey);
            const next = this.waiting.shift();
            if (next)
                next();
        }
    }
}
exports.googleVideoQueue = new GoogleVideoGenerationQueue();
