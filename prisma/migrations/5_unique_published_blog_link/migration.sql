-- Two published blog posts can't share a link (/blog/<postLink>); the API checks first, and this
-- index settles a race between two saves. Archived posts and other post types may reuse a link.
CREATE UNIQUE INDEX "postTable_published_blog_postLink_key" ON "postTable"("postLink") WHERE ("postType" = 'blog' AND "postStatus" = 'publish');
