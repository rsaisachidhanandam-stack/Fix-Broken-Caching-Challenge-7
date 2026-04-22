# Changes Made to SideHustle Backend (Caching Fixes)

This document outlines the identified issues and the implemented fixes for the caching system in the student side-hustle platform.

## 1. Identified Issues

### ❌ Inconsistent Data (Stale Cache)
- **Problem**: Deleted or updated tasks still appeared in the API responses because the cache was never invalidated after write operations.
- **Root Cause**: The `DELETE /tasks/:id` and `POST /tasks` routes lacked `cache.delete()` calls.

### ❌ Generic Cache Keys
- **Problem**: `GET /tasks` used a single `global_data_key` for everything, which could lead to collisions if more list-based endpoints were added.
- **Root Cause**: Hardcoded string keys without namespacing.

### ❌ Memory Leaks (Missing TTL)
- **Problem**: The `Map` object would grow indefinitely as new tasks were added and cached, never expiring old entries.
- **Root Cause**: Use of standard JavaScript `Map` without a Time-To-Live (TTL) mechanism.

### ❌ Improper Async Handling
- **Problem**: The code was caching the *Promise* object instead of the resolved data in some routes, and missing `await` when retrieving from cache.
- **Root Cause**: Storing `prisma.task.findMany()` directly without awaiting it first.

### ❌ Caching Null/Invalid Responses
- **Problem**: If a task was not found (null), it was still cached, meaning subsequent requests for the same non-existent ID would return `null` from cache instead of checking the DB again or returning 404 correctly.
- **Root Cause**: No validation check before `cache.set()`.

### ❌ Broken Error Handling & Status Codes
- **Problem**: Errors were swallowed with `console.log`, leaving requests hanging. All responses used `200 OK`, even for resource creation or deletion.
- **Root Cause**: Missing `next(err)` and hardcoded `res.status(200)`.

---

## 2. Improvements Implemented

### ✅ Refactored Cache Service (`src/cacheService.js`)
- Created a dedicated `CacheService` class to encapsulate caching logic.
- **TTL Support**: Each cached item now has an expiry timestamp. Expired items are automatically removed upon access.
- **Namespace Support**: Implemented namespaced keys (e.g., `tasks:list`, `tasks:id:1`) to prevent collisions and allow targeted invalidation.

### ✅ Automatic Cache Invalidation
- **POST /tasks**: Now invalidates the `tasks:list` cache key so that the new task shows up immediately.
- **DELETE /tasks/:id**: Now invalidates both the `tasks:list` and the specific `tasks:id:X` cache keys.

### ✅ Proper Async/Await Flow
- Ensured all database queries are `awaited` before caching the result.
- Cleaned up the retrieval logic to handle data consistently.

### ✅ Validation and Null Safety
- Added checks to prevent caching of `null` or `undefined` results.
- Implemented proper 404 handling for non-existent tasks.

### ✅ Standardized HTTP Status Codes
- `POST` now returns `201 Created`.
- `DELETE` now returns `204 No Content`.
- Added 400 Bad Request for invalid inputs (e.g., non-numeric IDs).

### ✅ Centralized Error Handling
- Added a global error handler middleware in `index.js`.
- All catch blocks now use `next(err)` to ensure errors are reported to the client as JSON instead of hanging.

---

## 3. Implementation Details

- **Files Modified**: `src/index.js`
- **Files Created**: `src/cacheService.js`, `Changes.md`
- **Cache Strategy**: Look-aside caching with write-through invalidation.
- **Default TTL**: 60 seconds (configurable in `CacheService`).
