# Common Response Contracts

Shared response envelopes and pagination response helpers live here.

Current implementation:

- `ApiSuccessResponse`
- `ApiErrorResponse`
- `createPaginatedResponse`

Controllers should return raw business data and let global interceptors wrap successful responses.
