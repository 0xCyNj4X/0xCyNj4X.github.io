#!/usr/bin/env ruby
# frozen_string_literal: true

# Use underscores instead of hyphens for spaces/punctuation in post, category, and tag URL slugs.
module Jekyll
  module Utils
    class << self
      alias_method :orig_slugify, :slugify

      def slugify(string, mode: nil, cased: false)
        slug = orig_slugify(string, mode: mode, cased: cased)
        return slug if slug.nil? || mode == "none"

        normalized = slug.tr("-", "_").gsub(/_+/, "_").gsub(/\A_+|_+\z/, "")
        normalized.empty? ? slug : normalized
      end
    end
  end
end

Jekyll::Hooks.register :posts, :post_init do |post|
  raw_slug = post.data["slug"]
  next unless raw_slug.is_a?(String) && !raw_slug.empty?

  normalized = raw_slug.tr("-", "_").gsub(/_+/, "_").gsub(/\A_+|_+\z/, "")
  post.data["slug"] = normalized unless normalized.empty?
end
