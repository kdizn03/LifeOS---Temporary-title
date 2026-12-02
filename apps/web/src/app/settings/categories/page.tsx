"use client";

import { ApiClientError } from "@lifeos/api-client";
import { Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useCategories, useProductivityMutations, useTags } from "@/hooks/use-productivity";

const SWATCHES = ["#632D40", "#492634", "#D5B995", "#9BAA98", "#756C68"] as const;

function CategoriesTagsContent() {
  const categoriesQuery = useCategories();
  const tagsQuery = useTags();
  const mutations = useProductivityMutations();

  const [catName, setCatName] = useState("");
  const [catColor, setCatColor] = useState<string>("#632D40");
  const [catError, setCatError] = useState<string | null>(null);

  const [tagName, setTagName] = useState("");
  const [tagColor, setTagColor] = useState<string>("#D5B995");
  const [tagError, setTagError] = useState<string | null>(null);

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    setCatError(null);
    if (!catName.trim()) return;
    try {
      await mutations.createCategory.mutateAsync({ name: catName.trim(), color: catColor });
      setCatName("");
    } catch (err) {
      setCatError(err instanceof ApiClientError ? err.message : "Could not create category.");
    }
  };

  const handleCreateTag = async (e: FormEvent) => {
    e.preventDefault();
    setTagError(null);
    if (!tagName.trim()) return;
    try {
      await mutations.createTag.mutateAsync({ name: tagName.trim(), color: tagColor });
      setTagName("");
    } catch (err) {
      setTagError(err instanceof ApiClientError ? err.message : "Could not create tag.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Categories &amp; Tags
        </h1>
        <p className="text-sm text-muted-foreground">
          Organize tasks with unique per-account categories and multi-assign tags.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Categories */}
        <Card>
          <CardHeader>
            <CardTitle>Categories</CardTitle>
            <CardDescription>{categoriesQuery.data?.total ?? 0} categories</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={(e) => void handleCreateCategory(e)} className="space-y-3">
              <div className="flex gap-2">
                <Input
                  placeholder="New category name (e.g. Work, Study)"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                />
                <Button type="submit" disabled={!catName.trim() || mutations.createCategory.isPending}>
                  <Plus className="h-4 w-4" />
                  <span>Add</span>
                </Button>
              </div>
              <div className="flex items-center gap-2">
                {SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setCatColor(hex)}
                    className={`h-5 w-5 rounded-sm border ${
                      catColor === hex ? "ring-2 ring-ring ring-offset-1" : "border-border"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              {catError ? <p className="text-xs text-destructive">{catError}</p> : null}
            </form>

            <div className="space-y-2">
              {categoriesQuery.data?.items.length ? (
                categoriesQuery.data.items.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 rounded-sm"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="text-sm font-medium text-foreground">{cat.name}</span>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Delete ${cat.name}`}
                      onClick={() => mutations.deleteCategory.mutate(cat.id)}
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No categories created yet.</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Tags */}
        <Card>
          <CardHeader>
            <CardTitle>Tags</CardTitle>
            <CardDescription>{tagsQuery.data?.total ?? 0} tags</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={(e) => void handleCreateTag(e)} className="space-y-3">
              <div className="flex gap-2">
                <Input
                  placeholder="New tag name (e.g. Deep Focus, Quick Win)"
                  value={tagName}
                  onChange={(e) => setTagName(e.target.value)}
                />
                <Button type="submit" disabled={!tagName.trim() || mutations.createTag.isPending}>
                  <Plus className="h-4 w-4" />
                  <span>Add</span>
                </Button>
              </div>
              <div className="flex items-center gap-2">
                {SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setTagColor(hex)}
                    className={`h-5 w-5 rounded-sm border ${
                      tagColor === hex ? "ring-2 ring-ring ring-offset-1" : "border-border"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              {tagError ? <p className="text-xs text-destructive">{tagError}</p> : null}
            </form>

            <div className="space-y-2">
              {tagsQuery.data?.items.length ? (
                tagsQuery.data.items.map((tag) => (
                  <div
                    key={tag.id}
                    className="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 rounded-sm"
                        style={{ backgroundColor: tag.color }}
                      />
                      <span className="text-sm font-medium text-foreground">#{tag.name}</span>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Delete ${tag.name}`}
                      onClick={() => mutations.deleteTag.mutate(tag.id)}
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No tags created yet.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function CategoriesSettingsPage() {
  return (
    <ProtectedRoute>
      <CategoriesTagsContent />
    </ProtectedRoute>
  );
}
