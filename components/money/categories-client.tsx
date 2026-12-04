"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Pencil,
  Archive,
  ArchiveRestore,
  Trash2,
  Tags,
  Loader2,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MoneyNav } from "./money-nav";
import type { CategoryDTO } from "@/types/money";
import type { TransactionType } from "@prisma/client";

interface CategoriesClientProps {
  initialCategories: CategoryDTO[];
}

export function CategoriesClient({ initialCategories }: CategoriesClientProps) {
  const router = useRouter();
  const [categories, setCategories] =
    useState<CategoryDTO[]>(initialCategories);
  const [tab, setTab] = useState<TransactionType>("EXPENSE");
  const [showArchived, setShowArchived] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryDTO | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<TransactionType>("EXPENSE");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function refreshCategories() {
    const res = await fetch("/api/money/categories?includeArchived=true", {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { categories: CategoryDTO[] };
      setCategories(data.categories);
    }
    router.refresh();
  }

  function openCreate() {
    setEditingCat(null);
    setName("");
    setType(tab);
    setFormError(null);
    setDialogOpen(true);
  }

  function openRename(cat: CategoryDTO) {
    setEditingCat(cat);
    setName(cat.name);
    setType(cat.type);
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) {
      setFormError("Category name is required.");
      return;
    }

    setSubmitting(true);
    try {
      const url = editingCat
        ? `/api/money/categories/${editingCat.id}`
        : "/api/money/categories";
      const method = editingCat ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify(
          editingCat ? { name: name.trim() } : { name: name.trim(), type }
        ),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error ?? "Failed to save category.");
        return;
      }

      setDialogOpen(false);
      await refreshCategories();
    } catch {
      setFormError("Network error while saving category.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleArchiveToggle(cat: CategoryDTO) {
    setBusyId(cat.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/money/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ isArchived: !cat.isArchived }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to update category.");
        return;
      }
      await refreshCategories();
    } catch {
      setErrorMsg("Network error while updating category.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(cat: CategoryDTO) {
    const confirmMsg =
      cat.transactionCount > 0
        ? `Delete "${cat.name}"? Its ${cat.transactionCount} transaction(s) will be moved to the fallback category ("Other" / "Other Income").`
        : `Delete "${cat.name}"?`;
    if (!window.confirm(confirmMsg)) return;

    setBusyId(cat.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/money/categories/${cat.id}`, {
        method: "DELETE",
        cache: "no-store",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to delete category.");
        return;
      }
      await refreshCategories();
    } catch {
      setErrorMsg("Network error while deleting category.");
    } finally {
      setBusyId(null);
    }
  }

  const visible = categories.filter(
    (c) => c.type === tab && (showArchived ? true : !c.isArchived)
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#E2E8F0]">
            Financial Categories
          </h1>
          <p className="mt-1 text-sm text-[#A0ADB8]">
            Organize income and expense categories for budgets and reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <MoneyNav />
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New Category
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as TransactionType)}
        >
          <TabsList>
            <TabsTrigger value="EXPENSE">
              Expense (
              {categories.filter((c) => c.type === "EXPENSE" && !c.isArchived).length}
              )
            </TabsTrigger>
            <TabsTrigger value="INCOME">
              Income (
              {categories.filter((c) => c.type === "INCOME" && !c.isArchived).length}
              )
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex items-center gap-2 text-sm text-[#A0ADB8]">
          <Switch
            checked={showArchived}
            onCheckedChange={setShowArchived}
            aria-label="Show archived categories"
          />
          <span>Show archived</span>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-sm text-[#EF4444]">
          {errorMsg}
        </div>
      )}

      {visible.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Tags className="h-10 w-10 text-[#4A5568]" />
            <p className="mt-3 text-base font-medium text-[#E2E8F0]">
              No categories in this view
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {visible.map((cat) => {
            const isFallback =
              cat.isDefault &&
              (cat.name === "Other" || cat.name === "Other Income");
            const busy = busyId === cat.id;

            return (
              <Card key={cat.id}>
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#E2E8F0] truncate">
                        {cat.name}
                      </span>
                      {cat.isDefault && (
                        <Badge variant="secondary" className="text-[10px]">
                          Default
                        </Badge>
                      )}
                      {cat.isArchived && (
                        <Badge variant="warning" className="text-[10px]">
                          Archived
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#4A5568]">
                      {cat.transactionCount}{" "}
                      {cat.transactionCount === 1
                        ? "transaction"
                        : "transactions"}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={busy}
                      onClick={() => openRename(cat)}
                      title="Rename"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>

                    {!isFallback && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={busy}
                          onClick={() => handleArchiveToggle(cat)}
                          title={cat.isArchived ? "Restore" : "Archive"}
                        >
                          {cat.isArchived ? (
                            <ArchiveRestore className="h-4 w-4" />
                          ) : (
                            <Archive className="h-4 w-4" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={busy}
                          onClick={() => handleDelete(cat)}
                          title="Delete"
                          className="hover:text-[#EF4444]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingCat ? "Rename Category" : "Create Category"}
            </DialogTitle>
            <DialogDescription>
              {editingCat
                ? "Update the display name for this financial category."
                : `Add a new ${type.toLowerCase()} category.`}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            {formError && (
              <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#EF4444]">
                {formError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Category Name</Label>
              <Input
                id="cat-name"
                placeholder="e.g., Dining Out"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={60}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : editingCat ? (
                  "Save Name"
                ) : (
                  "Create Category"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
