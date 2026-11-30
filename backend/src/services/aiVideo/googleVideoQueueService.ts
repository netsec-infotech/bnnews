export type GoogleErrorCategory =
  | 'QUOTA_EXCEEDED'
  | 'TEMPORARY_CAPACITY'
  | 'CONCURRENCY_LIMIT'
  | 'MODEL_LIMITATION'
  | 'BILLING_REQUIRED'
  | 'UNKNOWN';

export interface GoogleLastRequestDiagnostic {
  status: 'SUCCESS' | 'FAILED' | 'NONE';
  timestamp: string;
  model: string;
  apiType: string;
  apiEndpoint: string;
  httpStatus?: number;
  errorCategory?: GoogleErrorCategory;
  providerCode?: string;
  errorMessage?: string;
  quotaMetric?: string;
  quotaLimit?: string;
  retryAfterSec?: number;
  recommendedAction?: string;
  operationId?: string;
}

export interface QueuedVideoJobRecord {
  jobId: string;
  articleId?: string;
  model: string;
  status: 'QUEUED' | 'PROCESSING' | 'FAILED' | 'COMPLETED';
  attempt: number;
  maxAttempts: number;
  errorCategory?: GoogleErrorCategory;
  errorMessage?: string;
  retryStatus: 'Disabled' | 'Scheduled' | 'None';
  createdAt: string;
  completedAt?: string;
  videoUrl?: string;
}

class GoogleVideoGenerationQueue {
  private maxConcurrentJobs = Number(process.env.GOOGLE_VIDEO_MAX_CONCURRENT) || 1;
  private queueCapacity = Number(process.env.GOOGLE_VIDEO_QUEUE_CAPACITY) || 10;
  private activeCount = 0;
  private waiting: Array<() => void> = [];
  private activeArticleKeys = new Set<string>();
  private recentJobs: QueuedVideoJobRecord[] = [];
  private jobCounter = 0;

  public lastRequest: GoogleLastRequestDiagnostic = {
    status: 'NONE',
    timestamp: '',
    model: '',
    apiType: '',
    apiEndpoint: '',
  };

  public setConfig(maxConcurrent?: number, capacity?: number) {
    if (maxConcurrent && maxConcurrent >= 1) this.maxConcurrentJobs = maxConcurrent;
    if (capacity && capacity >= 1) this.queueCapacity = capacity;
  }

  public getStatus() {
    return {
      activeJobs: this.activeCount,
      maxConcurrentJobs: this.maxConcurrentJobs,
      queuedJobs: this.waiting.length,
      queueCapacity: this.queueCapacity,
      lastRequest: this.lastRequest,
      recentJobs: this.recentJobs.slice(0, 20),
    };
  }

  public nextJobId(): string {
    this.jobCounter += 1;
    const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return `BNV-${d}-${String(this.jobCounter).padStart(3, '0')}`;
  }

  public recordJob(job: QueuedVideoJobRecord) {
    const idx = this.recentJobs.findIndex((j) => j.jobId === job.jobId);
    if (idx >= 0) {
      this.recentJobs[idx] = job;
    } else {
      this.recentJobs.unshift(job);
      if (this.recentJobs.length > 50) this.recentJobs.pop();
    }
  }

  public recordLastRequest(diag: GoogleLastRequestDiagnostic) {
    this.lastRequest = diag;
  }

  public async enqueue<T>(articleKey: string | undefined, task: () => Promise<T>): Promise<T> {
    if (articleKey && this.activeArticleKeys.has(articleKey)) {
      throw new Error(`DUPLICATE_JOB: Generation already in progress for ${articleKey}`);
    }
    if (this.waiting.length >= this.queueCapacity) {
      throw new Error(`QUEUE_FULL: BN News Video Generation Queue capacity (${this.queueCapacity}) reached.`);
    }

    if (articleKey) this.activeArticleKeys.add(articleKey);

    if (this.activeCount >= this.maxConcurrentJobs) {
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }

    this.activeCount += 1;
    try {
      return await task();
    } finally {
      this.activeCount = Math.max(0, this.activeCount - 1);
      if (articleKey) this.activeArticleKeys.delete(articleKey);
      const next = this.waiting.shift();
      if (next) next();
    }
  }
}

export const googleVideoQueue = new GoogleVideoGenerationQueue();
