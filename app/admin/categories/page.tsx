'use client';
import { useState, useEffect } from 'react';
import { PencilIcon, TrashIcon, PlusIcon, Squares2X2Icon } from '@heroicons/react/24/outline';
import PageHeader from '@/app/components/PageHeader';
import { adminPageStyles } from '@/lib/adminPageStyles';

interface Category {
  _id: string;
  name: string;
}

interface Subcategory {
  _id: string;
  category: string;
  name: string;
}

export default function CategoriesManagement() {
  const [activeTab, setActiveTab] = useState<'mme' | 'fixed'>('mme');
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editingSubcategory, setEditingSubcategory] = useState<Subcategory | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newSubcategory, setNewSubcategory] = useState({ category: '', name: '' });

  useEffect(() => {
    fetchCategories();
    fetchSubcategories();
  }, [activeTab]);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/categories/${activeTab === 'mme' ? 'mme' : 'fixedasset'}`);
      if (!response.ok) throw new Error('Failed to fetch categories');
      const data = await response.json();
      console.log('Fetched categories:', data); // Debug log
      setCategories(data);
    } catch (error) {
      console.error('Error fetching categories:', error); // Debug log
      setError('Failed to load categories');
    } finally {
      setLoading(false);
    }
  };

  const fetchSubcategories = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/subcategories/${activeTab === 'mme' ? 'mme' : 'fixedasset'}`);
      if (!response.ok) throw new Error('Failed to fetch subcategories');
      const data = await response.json();
      console.log('Fetched subcategories:', data); // Debug log
      setSubcategories(data);
    } catch (error) {
      console.error('Error fetching subcategories:', error); // Debug log
      setError('Failed to load subcategories');
    } finally {
      setLoading(false);
    }
  };

  const handleAddCategory = async () => {
    try {
      const response = await fetch(`/api/categories/${activeTab === 'mme' ? 'mme' : 'fixedasset'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newCategoryName }),
      });
      if (!response.ok) throw new Error('Failed to add category');
      fetchCategories();
      setNewCategoryName('');
    } catch (error) {
      console.error('Error adding category:', error); // Add debug log
      setError('Failed to add category');
    }
  };

  const handleUpdateCategory = async (category: Category) => {
    try {
      const response = await fetch(`/api/categories/${activeTab === 'mme' ? 'mme' : 'fixedasset'}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(category),
      });
      if (!response.ok) throw new Error('Failed to update category');
      fetchCategories();
      setEditingCategory(null);
    } catch (error) {
      console.error('Error updating category:', error); // Add debug log
      setError('Failed to update category');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!confirm('Are you sure you want to delete this category?')) return;
    
    try {
      const response = await fetch(`/api/categories/${activeTab}?id=${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete category');
      fetchCategories();
    } catch (error) {
      setError('Failed to delete category');
    }
  };

  const handleAddSubcategory = async () => {
    try {
      const response = await fetch(`/api/subcategories/${activeTab === 'mme' ? 'mme' : 'fixedasset'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSubcategory),
      });
      if (!response.ok) throw new Error('Failed to add subcategory');
      fetchSubcategories();
      setNewSubcategory({ category: '', name: '' });
    } catch (error) {
      console.error('Error adding subcategory:', error);
      setError('Failed to add subcategory');
    }
  };

  const handleUpdateSubcategory = async (subcategory: Subcategory) => {
    try {
      const response = await fetch(`/api/subcategories/${activeTab === 'mme' ? 'mme' : 'fixedasset'}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subcategory),
      });
      if (!response.ok) throw new Error('Failed to update subcategory');
      fetchSubcategories();
      setEditingSubcategory(null);
    } catch (error) {
      console.error('Error updating subcategory:', error);
      setError('Failed to update subcategory');
    }
  };

  const handleDeleteSubcategory = async (id: string) => {
    if (!confirm('Are you sure you want to delete this subcategory?')) return;
    
    try {
      const response = await fetch(`/api/subcategories/${activeTab}?id=${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete subcategory');
      fetchSubcategories();
    } catch (error) {
      setError('Failed to delete subcategory');
    }
  };

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setEditingSubcategory(prev => prev ? {
      _id: prev._id,
      category: e.target.value,
      name: prev.name
    } : null);
  };

  const styles = adminPageStyles;

  return (
    <div className={styles.bg}>
      <div className="app-page-container max-w-6xl">
        <PageHeader
          eyebrow="Administration"
          title="Categories"
          description="Keep MME and fixed asset taxonomies consistent with clearly organized categories and subcategories."
          icon={Squares2X2Icon}
          actions={
            <div className="flex flex-wrap gap-2" aria-label="Category type">
              <button
                type="button"
                onClick={() => setActiveTab('mme')}
                className={activeTab === 'mme' ? styles.button : styles.buttonSecondary}
                aria-pressed={activeTab === 'mme'}
              >
                MME Categories
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('fixed')}
                className={activeTab === 'fixed' ? styles.button : styles.buttonSecondary}
                aria-pressed={activeTab === 'fixed'}
              >
                Fixed Asset Categories
              </button>
            </div>
          }
        />

        {error && (
          <div role="alert" className="mb-6 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="grid items-start gap-6 xl:grid-cols-2">
          <section className={`${styles.card} p-5 md:p-6`} aria-labelledby="categories-heading">
            <div className="mb-5">
              <h2 id="categories-heading" className={`text-lg font-semibold ${styles.text}`}>Categories</h2>
              <p className={`mt-1 text-sm ${styles.textMuted}`}>Add a top-level group or rename an existing one inline.</p>
            </div>

            <div className="mb-5 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="New category name"
                aria-label="New category name"
                className={`${styles.input} min-w-0 flex-1 px-3.5 py-2.5`}
              />
              <button type="button" onClick={handleAddCategory} className={styles.button}>
                <PlusIcon className="h-4 w-4" />
                Add Category
              </button>
            </div>

            <div className="space-y-2">
              {categories.map((category) => (
                <div
                  key={category._id}
                  className="flex min-h-[58px] items-center justify-between gap-3 rounded-xl border border-primary-light bg-primary-slate p-3"
                >
                  {editingCategory?._id === category._id ? (
                    <input
                      type="text"
                      value={editingCategory.name}
                      onChange={(e) => setEditingCategory(prev => prev ? { ...prev, name: e.target.value } : null)}
                      aria-label="Category name"
                      className={`${styles.input} mr-1 min-w-0 flex-1 px-3 py-2`}
                    />
                  ) : (
                    <span className={`min-w-0 flex-1 break-words text-sm font-medium ${styles.text}`}>{category.name}</span>
                  )}

                  <div className="flex shrink-0 gap-2">
                    {editingCategory?._id === category._id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleUpdateCategory(editingCategory)}
                          className={`${styles.button} !min-h-9 px-3 py-1.5 text-xs`}
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCategory(null)}
                          className={`${styles.buttonSecondary} !min-h-9 px-3 py-1.5 text-xs`}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setEditingCategory(category)}
                          className={`${styles.buttonSecondary} !min-h-9 !p-2`}
                          title="Edit category"
                          aria-label={`Edit ${category.name}`}
                        >
                          <PencilIcon className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(category._id)}
                          className={`${styles.buttonDanger} !min-h-9 !p-2`}
                          title="Delete category"
                          aria-label={`Delete ${category.name}`}
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className={`${styles.card} p-5 md:p-6`} aria-labelledby="subcategories-heading">
            <div className="mb-5">
              <h2 id="subcategories-heading" className={`text-lg font-semibold ${styles.text}`}>Subcategories</h2>
              <p className={`mt-1 text-sm ${styles.textMuted}`}>Create more specific groups within a parent category.</p>
            </div>

            <div className="mb-5 grid gap-2 sm:grid-cols-2">
              <select
                value={newSubcategory.category}
                onChange={(e) => setNewSubcategory(prev => ({ ...prev, category: e.target.value }))}
                aria-label="Parent category"
                className={`${styles.input} px-3.5 py-2.5`}
              >
                <option value="">Select Category</option>
                {categories.map((category) => (
                  <option key={category._id} value={category.name}>
                    {category.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newSubcategory.name}
                onChange={(e) => setNewSubcategory(prev => ({ ...prev, name: e.target.value }))}
                placeholder="New subcategory name"
                aria-label="New subcategory name"
                className={`${styles.input} min-w-0 px-3.5 py-2.5`}
              />
              <button
                type="button"
                onClick={handleAddSubcategory}
                disabled={!newSubcategory.category || !newSubcategory.name}
                className={`${styles.button} sm:col-span-2 sm:justify-self-start`}
              >
                <PlusIcon className="h-4 w-4" />
                Add Subcategory
              </button>
            </div>

            <div className="space-y-2">
              {subcategories.map((subcategory) => (
                <div
                  key={subcategory._id}
                  className="flex min-h-[58px] items-center justify-between gap-3 rounded-xl border border-primary-light bg-primary-slate p-3"
                >
                  {editingSubcategory?._id === subcategory._id ? (
                    <div className="mr-1 flex min-w-0 flex-1 flex-col gap-2 sm:flex-row">
                      <select
                        value={editingSubcategory.category}
                        onChange={(e) => setEditingSubcategory(prev => prev ? {
                          _id: prev._id,
                          category: prev.category,
                          name: e.target.value
                        } : null)}
                        aria-label="Subcategory parent"
                        className={`${styles.input} min-w-0 px-3 py-2`}
                      >
                        {categories.map((category) => (
                          <option key={category._id} value={category.name}>
                            {category.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={editingSubcategory.name}
                        onChange={(e) => setEditingSubcategory(prev =>
                          prev ? { ...prev, name: e.target.value } : null
                        )}
                        aria-label="Subcategory name"
                        className={`${styles.input} min-w-0 flex-1 px-3 py-2`}
                      />
                    </div>
                  ) : (
                    <div className={`flex min-w-0 flex-1 flex-wrap items-center gap-2 text-sm ${styles.text}`}>
                      <span className={styles.textMuted}>{subcategory.category}</span>
                      <span aria-hidden className="text-text-muted">→</span>
                      <span className="break-words font-medium">{subcategory.name}</span>
                    </div>
                  )}

                  <div className="flex shrink-0 gap-2">
                    {editingSubcategory?._id === subcategory._id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleUpdateSubcategory(editingSubcategory)}
                          className={`${styles.button} !min-h-9 px-3 py-1.5 text-xs`}
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSubcategory(null)}
                          className={`${styles.buttonSecondary} !min-h-9 px-3 py-1.5 text-xs`}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setEditingSubcategory(subcategory)}
                          className={`${styles.buttonSecondary} !min-h-9 !p-2`}
                          title="Edit subcategory"
                          aria-label={`Edit ${subcategory.name}`}
                        >
                          <PencilIcon className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSubcategory(subcategory._id)}
                          className={`${styles.buttonDanger} !min-h-9 !p-2`}
                          title="Delete subcategory"
                          aria-label={`Delete ${subcategory.name}`}
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
} 