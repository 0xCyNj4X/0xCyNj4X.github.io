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

Jekyll::Hooks.register [:posts, :documents], :post_init do |doc|
  raw_slug = doc.data["slug"]
  if raw_slug.is_a?(String) && !raw_slug.empty?
    normalized = raw_slug.tr("-", "_").gsub(/_+/, "_").gsub(/\A_+|_+\z/, "")
    doc.data["slug"] = normalized unless normalized.empty?
  elsif doc.respond_to?(:collection) && %w[flashcards quizzes].include?(doc.collection.label)
    base = doc.basename_without_ext.sub(/\A\d{4}-\d{2}-\d{2}-/, "")
    normalized = Jekyll::Utils.slugify(base)
    doc.data["slug"] = normalized unless normalized.nil? || normalized.empty?
  end
end
