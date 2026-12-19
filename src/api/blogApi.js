import { api } from './axios';

// Admin Blog API (posts for the FunFin website). Super admins and the
// marketing role only; the backend refuses everyone else with 403. The axios
// response interceptor already unwraps `response.data`, so these resolve
// directly to the JSON body.
//
// `silentForbidden` keeps a 403 on these calls from signing the user out
// (axios.js): a refused blog call is not a sign the session went bad.
const opts = { silentForbidden: true };

// The website draws a cover for each of these when a post has no cover image.
export const BLOG_CATEGORIES = ['Basics', 'Charts', 'Risk', 'Markets', 'Psychology'];

export const blogApi = {
  // GET /blog/posts?skip&limit&status=draft|published&q -> { items, total }
  // Items omit `body`. Sorted by updatedAt, newest first. limit max 100.
  list: async (params = {}) => api.get('/blog/posts', { ...opts, params }),

  // GET /blog/posts/{id} -> post with body
  get: async (id) => api.get(`/blog/posts/${id}`, opts),

  // POST { title, slug?, excerpt, category, coverImage?, body, tags?, seo?, readMinutes?, authorName? }
  // -> 201 post (draft). Without a slug the server derives one from the title (and suffixes it).
  create: async (values) => api.post('/blog/posts', values, opts),

  // PATCH partial of the create fields -> post. `seo`, when sent, replaces the whole object.
  update: async (id, values) => api.patch(`/blog/posts/${id}`, values, opts),

  // POST -> post (published; publishedAt set on first publish)
  publish: async (id) => api.post(`/blog/posts/${id}/publish`, null, opts),

  // POST -> post (back to draft; publishedAt kept)
  unpublish: async (id) => api.post(`/blog/posts/${id}/unpublish`, null, opts),

  // DELETE -> { message } (hard delete)
  remove: async (id) => api.delete(`/blog/posts/${id}`, opts),
};
