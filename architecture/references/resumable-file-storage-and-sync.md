---
title: "Resumable File Storage and Sync"
domain: architecture
category: "system-design"
status: draft
last_reviewed: 2026-10-14
tags: [system-design, file-storage, object-storage, resumable-upload, synchronization]
applies_to: ["file upload services", "cloud drive products", "large-object workflows"]
related: []
intended_use: [human-reference, agent-reference, implementation-reference]
intended_agents: [architecture, backend, devops]
---

# Resumable File Storage and Sync

## Purpose

Design file storage so metadata, binary content, upload progress, access control, and synchronization can scale independently. Large files should not pass through application servers unnecessarily.

## Decision Summary

- Store file metadata and permissions in a transactional database.
- Store file bytes in object storage and transfer them with signed URLs.
- Use multipart or resumable uploads for large objects and unreliable networks.
- Make upload completion an explicit state transition after integrity verification.
- Process thumbnails, previews, virus scanning, indexing, and notifications asynchronously.

## Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Initiated
    Initiated --> Uploading
    Uploading --> Uploaded: all parts received
    Uploaded --> Verifying
    Verifying --> Available: checksum and policy pass
    Verifying --> Rejected: validation fails
    Available --> Deleted
```

## Validation

Test interrupted uploads, retries, duplicate parts, checksum mismatch, expired signed URLs, unauthorized access, malware detection failure, orphan cleanup, and concurrent edits. Measure storage growth, upload completion rate, processing lag, and sync conflict rate.

## Anti-Patterns

- Streaming every file through an API server.
- Marking metadata available before bytes are durable and verified.
- Using filenames as unique identifiers.
- Letting background processors mutate permissions without an authorization boundary.
- Forgetting cleanup for abandoned multipart uploads.

## Source Inspiration

This guide was inspired by:

- [ARQUITETANDO O GOOGLE DRIVE NA PRÁTICA | SYSTEM DESIGN](https://www.youtube.com/watch?v=qMPfjCH3qQU): separating metadata, object storage, upload flow, synchronization, and asynchronous processing.

## References

- Object-storage multipart upload and signed-URL patterns.
