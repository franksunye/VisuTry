'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import Image from 'next/image';
import { getTryOnConfig, type TryOnType } from '@/config/try-on-types';

interface TryOnTask {
  id: string;
  userId: string | null;
  type?: TryOnType;
  userImageUrl: string;
  itemImageUrl?: string;
  glassesImageUrl?: string;
  resultImageUrl: string | null;
  status: string;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  metadata?: any;
  user: {
    id: string;
    name: string | null;
    email: string;
    createdAt: string;
  } | null;
}

interface FileDiagnostics {
  name?: string;
  type?: string;
  size?: number;
  sha256?: string;
}

interface TaskDiagnostics {
  userFile?: FileDiagnostics;
  itemFile?: FileDiagnostics;
  sameObjectReference?: boolean;
  sameFileName?: boolean;
  sameFileSize?: boolean;
  sameContentSha256?: boolean;
}

interface UploadDiagnostics {
  userImageUrl?: string;
  itemImageUrl?: string;
  identicalUploadUrls?: boolean;
}

interface TryOnDetailDialogProps {
  taskId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}

export default function TryOnDetailDialog({
  taskId,
  open,
  onOpenChange,
  onDeleted,
}: TryOnDetailDialogProps) {
  const [task, setTask] = useState<TryOnTask | null>(null);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showImages, setShowImages] = useState(false);

  const inputDiagnostics = task?.metadata?.inputDiagnostics as TaskDiagnostics | undefined;
  const uploadDiagnostics = task?.metadata?.uploadDiagnostics as UploadDiagnostics | undefined;

  useEffect(() => {
    setShowImages(false);
    setTask(null);
    if (!open || !taskId) return;
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    void fetch(`/api/admin/try-on/${encodeURIComponent(taskId)}`, { signal, cache: 'no-store' })
      .then(response => response.json())
      .then(data => {
        if (!signal.aborted && data.success && data.data?.id === taskId) setTask(data.data);
      })
      .catch(() => {
        if (!signal.aborted) console.error('Failed to load task');
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [open, taskId]);

  // 删除任务
  const handleDelete = async () => {
    if (!taskId) return;
    if (!confirm('Are you sure you want to delete this try-on task and all associated files?')) {
      return;
    }

    setDeleting(true);
    try {
      const response = await fetch(`/api/admin/try-on/${taskId}`, {
        method: 'DELETE',
      });

      const data = await response.json();
      if (data.success) {
        alert(`Successfully deleted task and ${data.data.deletedFiles} files`);
        onOpenChange(false);
        if (onDeleted) onDeleted();
      } else {
        alert(`Failed to delete: ${data.error}`);
      }
    } catch (error) {
      console.error('Failed to delete task:', error);
      alert('Failed to delete task');
    } finally {
      setDeleting(false);
    }
  };

  if (loading || !open || !task || task.id !== taskId) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Loading...</DialogTitle>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    );
  }

  const renderBoolean = (value: boolean | undefined) => {
    if (value === undefined) return 'N/A';
    return value ? 'Yes' : 'No';
  };

  const renderFileDiagnostics = (label: string, file?: FileDiagnostics) => {
    if (!file) return null;

    return (
      <div className="rounded border p-3 space-y-1">
        <h4 className="text-xs font-medium text-foreground">{label}</h4>
        <div className="text-xs text-muted-foreground">
          <div>Name: {file.name || 'N/A'}</div>
          <div>Type: {file.type || 'N/A'}</div>
          <div>Size: {typeof file.size === 'number' ? `${file.size} bytes` : 'N/A'}</div>
          <div className="break-all">SHA256: {file.sha256 || 'N/A'}</div>
        </div>
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Try-On Task Details</DialogTitle>
          <DialogDescription>
            Task ID: {task.id}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* 任务状态和类型 */}
          <div>
            <h3 className="text-sm font-medium mb-2">Status & Type</h3>
            <div className="flex gap-2">
              <Badge
                variant={
                  task.status === 'COMPLETED' ? 'default' :
                  task.status === 'PROCESSING' ? 'secondary' :
                  task.status === 'FAILED' ? 'destructive' :
                  'outline'
                }
              >
                {task.status}
              </Badge>
              {task.type && (
                <Badge variant="outline">
                  {getTryOnConfig(task.type).icon} {getTryOnConfig(task.type).name}
                </Badge>
              )}
            </div>
            {task.errorMessage && (
              <p className="text-sm text-red-600 mt-2">{task.errorMessage}</p>
            )}
          </div>

          {/* 用户信息 */}
          <div>
            <h3 className="text-sm font-medium mb-2">User Information</h3>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-muted-foreground">Name:</span>{' '}
                {task.user?.name || 'N/A'}
              </div>
              <div>
                <span className="text-muted-foreground">Email:</span>{' '}
                {task.user?.email || 'N/A'}
              </div>
              <div>
                <span className="text-muted-foreground">User ID:</span>{' '}
                <span className="font-mono text-xs">{task.user?.id || task.userId || 'N/A'}</span>
              </div>
            </div>
          </div>

          {/* 时间信息 */}
          <div>
            <h3 className="text-sm font-medium mb-2">Timeline</h3>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-muted-foreground">Created:</span>{' '}
                {new Date(task.createdAt).toLocaleString()}
              </div>
              <div>
                <span className="text-muted-foreground">Updated:</span>{' '}
                {new Date(task.updatedAt).toLocaleString()}
              </div>
            </div>
          </div>

          {/* 图片 URL */}
          <div>
            <h3 className="text-sm font-medium mb-2">Image URLs</h3>
            <div className="space-y-2 text-xs font-mono">
              <div>
                <span className="text-muted-foreground">User Image:</span>
                <br />
                <a
                  href={task.userImageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline break-all"
                >
                  {task.userImageUrl}
                </a>
              </div>
              <div>
                <span className="text-muted-foreground">
                  {task.type ? getTryOnConfig(task.type).name : 'Item'} Image:
                </span>
                <br />
                <a
                  href={task.itemImageUrl || task.glassesImageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline break-all"
                >
                  {task.itemImageUrl || task.glassesImageUrl}
                </a>
              </div>
              {task.resultImageUrl && (
                <div>
                  <span className="text-muted-foreground">Result Image:</span>
                  <br />
                  <a
                    href={task.resultImageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline break-all"
                  >
                    {task.resultImageUrl}
                  </a>
                </div>
              )}
            </div>
        </div>

        {task.metadata?.description && (
          <div>
            <h3 className="text-sm font-medium mb-2">AI Analysis</h3>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
              {task.metadata.description}
            </p>
          </div>
        )}

        {(inputDiagnostics || uploadDiagnostics) && (
          <div>
            <h3 className="text-sm font-medium mb-2">Diagnostics</h3>
            <div className="space-y-3">
              {inputDiagnostics && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {renderFileDiagnostics('User File', inputDiagnostics.userFile)}
                    {renderFileDiagnostics('Item File', inputDiagnostics.itemFile)}
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                    <div className="rounded border p-2">
                      <div className="text-muted-foreground">Same Object</div>
                      <div className="font-medium">{renderBoolean(inputDiagnostics.sameObjectReference)}</div>
                    </div>
                    <div className="rounded border p-2">
                      <div className="text-muted-foreground">Same Name</div>
                      <div className="font-medium">{renderBoolean(inputDiagnostics.sameFileName)}</div>
                    </div>
                    <div className="rounded border p-2">
                      <div className="text-muted-foreground">Same Size</div>
                      <div className="font-medium">{renderBoolean(inputDiagnostics.sameFileSize)}</div>
                    </div>
                    <div className="rounded border p-2">
                      <div className="text-muted-foreground">Same Content</div>
                      <div className="font-medium">{renderBoolean(inputDiagnostics.sameContentSha256)}</div>
                    </div>
                  </div>
                </div>
              )}

              {uploadDiagnostics && (
                <div className="rounded border p-3 space-y-2 text-xs text-muted-foreground">
                  <h4 className="text-xs font-medium text-foreground">Upload Check</h4>
                  <div>User URL Same As Task: {renderBoolean(uploadDiagnostics.userImageUrl === task.userImageUrl)}</div>
                  <div>Item URL Same As Task: {renderBoolean(uploadDiagnostics.itemImageUrl === (task.itemImageUrl || task.glassesImageUrl))}</div>
                  <div>Identical Upload URLs: {renderBoolean(uploadDiagnostics.identicalUploadUrls)}</div>
                  <div className="break-all">Logged User URL: {uploadDiagnostics.userImageUrl || 'N/A'}</div>
                  <div className="break-all">Logged Item URL: {uploadDiagnostics.itemImageUrl || 'N/A'}</div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 图片预览 */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium">Image Preview</h3>
            <Button
                variant="outline"
                size="sm"
                onClick={() => setShowImages(!showImages)}
              >
                {showImages ? 'Hide Images' : 'Show Images'}
              </Button>
            </div>

            {showImages && (
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-2">User Image</p>
                  <div className="relative aspect-square border rounded overflow-hidden">
                    <Image
                      src={task.userImageUrl}
                      alt="User"
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </div>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-2">
                    {task.type ? getTryOnConfig(task.type).name : 'Item'} Image
                  </p>
                  <div className="relative aspect-square border rounded overflow-hidden">
                    <Image
                      src={task.itemImageUrl || task.glassesImageUrl || ''}
                      alt={task.type ? getTryOnConfig(task.type).name : 'Item'}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </div>
                </div>
                {task.resultImageUrl && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-2">Result Image</p>
                    <div className="relative aspect-square border rounded overflow-hidden">
                      <Image
                        src={task.resultImageUrl}
                        alt="Result"
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={deleting}
          >
            {deleting ? 'Deleting...' : 'Delete Task & Files'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
