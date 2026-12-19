import { listArticles, readArticle, validSlug, type Article } from "./posts-store";
export type Post = Article;
export type PostMeta = Article["meta"];
export function getAllPosts(): Post[] { return listArticles(undefined, true); }
export function getPostBySlug(slug: string): Post | null { if (!validSlug(slug)) return null; const post = readArticle(slug); return post?.meta.published ? post : null; }
