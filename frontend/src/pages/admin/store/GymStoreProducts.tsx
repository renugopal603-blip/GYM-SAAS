import { useState, useEffect, useCallback } from 'react';
import {
  Plus, Search, Loader2, Pencil, Trash2, ImageIcon, Package,
  RefreshCw, X, Upload
} from 'lucide-react';
import api from '../../../utils/api';
import { useAuth } from '../../../contexts/AuthContext';

const getApiOrigin = (): string => {
  return String(api.defaults.baseURL || '').replace(/\/api\/?$/, '');
};

const resolveWebMediaUrl = (url?: string): string => {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^(data|blob):/i.test(trimmed)) return trimmed;
  const origin = getApiOrigin();
  if (trimmed.startsWith('/')) return `${origin}${trimmed}`;
  const localMatch = trimmed.match(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/.*)$/i);
  if (localMatch && origin) return `${origin}${localMatch[3]}`;
  return trimmed;
};

const compressImageToDataUrl = (file: File, maxDim = 720, quality = 0.78): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round((img.width || 1) * scale));
        const height = Math.max(1, Math.round((img.height || 1) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });

const PRODUCT_TYPE_CONFIG: Record<string, {
  hasVariants: boolean;
  variantFields: { name: string; label: string; placeholder: string }[];
  fields: { name: string; label: string; type: 'text' | 'number' | 'select' | 'date'; options?: string[]; placeholder?: string }[];
}> = {
  'Supplements': {
    hasVariants: true,
    variantFields: [{ name: 'flavour', label: 'Flavour', placeholder: 'e.g. Chocolate' }, { name: 'weight', label: 'Weight/Volume', placeholder: 'e.g. 1kg' }],
    fields: [
      { name: 'form', label: 'Form', type: 'select', options: ['Powder', 'Capsule', 'Liquid', 'Tablet', 'Bar'] },
      { name: 'servings', label: 'Servings', type: 'number', placeholder: 'e.g. 30' },
      { name: 'dietary', label: 'Dietary Preference', type: 'select', options: ['Vegetarian', 'Non-Vegetarian', 'Vegan'] },
      { name: 'expiryDate', label: 'Expiry Date', type: 'date' }
    ]
  },
  'Nutrition & Healthy Snacks': {
    hasVariants: true,
    variantFields: [{ name: 'flavour', label: 'Flavour', placeholder: 'e.g. Peanut Butter' }],
    fields: [
      { name: 'dietary', label: 'Dietary Preference', type: 'select', options: ['Vegetarian', 'Non-Vegetarian', 'Vegan', 'Gluten-Free'] },
      { name: 'calories', label: 'Calories per serving', type: 'number' },
      { name: 'expiryDate', label: 'Expiry Date', type: 'date' }
    ]
  },
  'Fitness Drinks': {
    hasVariants: true,
    variantFields: [{ name: 'flavour', label: 'Flavour', placeholder: 'e.g. Berry' }, { name: 'volume', label: 'Volume (ml)', placeholder: 'e.g. 500' }],
    fields: [
      { name: 'drinkType', label: 'Drink Type', type: 'select', options: ['Energy Drink', 'Protein Shake', 'Electrolytes', 'Pre-Workout'] },
      { name: 'sugarFree', label: 'Sugar Free', type: 'select', options: ['Yes', 'No'] },
      { name: 'expiryDate', label: 'Expiry Date', type: 'date' }
    ]
  },
  'Gym Accessories': {
    hasVariants: true,
    variantFields: [{ name: 'color', label: 'Color', placeholder: 'e.g. Black' }, { name: 'size', label: 'Size', placeholder: 'e.g. Medium' }],
    fields: [
      { name: 'material', label: 'Material', type: 'text' }
    ]
  },
  'Yoga & Recovery': {
    hasVariants: true,
    variantFields: [{ name: 'color', label: 'Color', placeholder: 'e.g. Blue' }, { name: 'thickness', label: 'Thickness/Variant', placeholder: 'e.g. 6mm' }],
    fields: [
      { name: 'material', label: 'Material', type: 'text' }
    ]
  },
  'Gym Clothing': {
    hasVariants: true,
    variantFields: [{ name: 'size', label: 'Size', placeholder: 'e.g. L' }, { name: 'color', label: 'Color', placeholder: 'e.g. Black' }],
    fields: [
      { name: 'gender', label: 'Gender', type: 'select', options: ['Men', 'Women', 'Unisex'] },
      { name: 'fit', label: 'Fit Type', type: 'select', options: ['Slim Fit', 'Regular Fit', 'Compression', 'Oversized'] },
      { name: 'material', label: 'Material', type: 'text' }
    ]
  },
  'Gym Merchandise': {
    hasVariants: true,
    variantFields: [{ name: 'size', label: 'Size', placeholder: 'e.g. L' }, { name: 'color', label: 'Color', placeholder: 'e.g. Black' }],
    fields: []
  },
  'Fitness Monitoring': {
    hasVariants: true,
    variantFields: [{ name: 'color', label: 'Color', placeholder: 'e.g. Silver' }],
    fields: [
      { name: 'connectivity', label: 'Connectivity', type: 'select', options: ['Bluetooth', 'Wi-Fi', 'Both', 'None'] },
      { name: 'warranty', label: 'Warranty (Months)', type: 'number' }
    ]
  },
  'Personal Care': {
    hasVariants: true,
    variantFields: [{ name: 'size', label: 'Volume/Weight', placeholder: 'e.g. 250ml' }, { name: 'fragrance', label: 'Fragrance', placeholder: 'e.g. Mint' }],
    fields: [
      { name: 'type', label: 'Type', type: 'select', options: ['Deodorant', 'Body Wash', 'Shampoo', 'Cream', 'Other'] },
      { name: 'expiryDate', label: 'Expiry Date', type: 'date' }
    ]
  },
  'Healthy Meals': {
    hasVariants: false,
    variantFields: [],
    fields: [
      { name: 'dietary', label: 'Dietary Preference', type: 'select', options: ['Vegetarian', 'Non-Vegetarian', 'Vegan', 'Keto'] },
      { name: 'calories', label: 'Calories', type: 'number' },
      { name: 'protein', label: 'Protein (g)', type: 'number' }
    ]
  },
  'Other': {
    hasVariants: false,
    variantFields: [],
    fields: []
  }
};

const emptyForm = {
  name: '',
  description: '',
  brand: '',
  sku: '',
  categoryName: 'General',
  image: '',
  sellingPrice: '',
  discountPrice: '',
  stock: '' as string | number,
  status: 'Active',
  availability: 'Both',
  fulfilmentType: 'Gym Pickup',
  lowStockThreshold: '' as string | number,
  productType: 'Supplements',
  hasVariants: false,
  attributes: {} as any,
  variants: [] as any[],
};

const GymStoreProducts = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>(['Uncategorized']);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');
  const [inventory, setInventory] = useState('all');
  const [filterProductType, setFilterProductType] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');

  const loadCategories = async (pType?: string) => {
    try {
      const qs = pType && pType !== 'all' ? `?productType=${encodeURIComponent(pType)}` : '';
      const res = await api.get(`/store/admin/categories${qs}`);
      const cats = (res.data.categories || []).filter((c: any) => c.status === 'Active').map((c: any) => c.name);
      const distinct = Array.from(new Set([...cats, 'Uncategorized']));
      setCategories(distinct);
    } catch (err) {
      console.error(err);
    }
  };

  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (category !== 'all') params.set('category', category);
      if (status !== 'all') params.set('status', status);
      if (inventory !== 'all') params.set('inventory', inventory);
      if (filterProductType !== 'all') params.set('productType', filterProductType);
      params.set('limit', '200');
      const res = await api.get(`/store/admin/products?${params.toString()}`);
      setProducts(res.data.products || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [search, category, status, inventory, filterProductType]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    loadCategories(filterProductType !== 'all' ? filterProductType : undefined);
  }, [filterProductType, user?.id]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setPreviewUrl('');
    setModalOpen(true);
  };

  const openEdit = (p: any) => {
    setEditing(p);
    setForm({
      name: p.name,
      description: p.description || '',
      brand: p.brand || '',
      sku: p.sku || '',
      categoryName: p.categoryName,
      image: p.image || '',
      sellingPrice: String(p.sellingPrice),
      discountPrice: p.discountPrice ? String(p.discountPrice) : '',
      stock: p.stock !== undefined && p.stock !== null ? String(p.stock) : '',
      status: p.status,
      availability: p.availability,
      fulfilmentType: p.fulfilmentType,
      lowStockThreshold: p.lowStockThreshold !== undefined && p.lowStockThreshold !== null ? String(p.lowStockThreshold) : '',
      productType: p.productType || 'Supplements',
      hasVariants: p.hasVariants || false,
      attributes: p.attributes || {},
      variants: (p.variants || []).map((v: any) => ({
        ...v,
        price: String(v.price),
        discountPrice: v.discountPrice ? String(v.discountPrice) : '',
        stock: v.stock !== undefined && v.stock !== null ? String(v.stock) : ''
      })),
    });
    setPreviewUrl(resolveWebMediaUrl(p.image || ''));
    setModalOpen(true);
  };

  const onFileUpload = async (e: any) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingImg(true);
      try {
        const dataUrl = await compressImageToDataUrl(file);
        setForm((f: any) => ({ ...f, image: dataUrl }));
        setPreviewUrl(dataUrl);
        return;
      } catch {
        // Fallback to backend upload endpoint when browser canvas conversion fails
      }
      const fd = new FormData();
      fd.append('image', file);
      const res = await api.post('/store/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      const url = resolveWebMediaUrl(res.data.url);
      setForm((f: any) => ({ ...f, image: url }));
      setPreviewUrl(url);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Image upload failed');
    } finally {
      setUploadingImg(false);
    }
  };

  const saveProduct = async () => {
    if (!form.name.trim() || !form.productType.trim()) {
      alert('Product name and product type are required.');
      return;
    }
    if (!form.hasVariants) {
      if (form.sellingPrice === '') {
        alert('Selling price is required.');
        return;
      }
      if (Number(form.sellingPrice) < 0) {
        alert('Selling price cannot be negative.');
        return;
      }
      if (form.discountPrice !== '' && Number(form.discountPrice) >= Number(form.sellingPrice)) {
        alert('Discount amount cannot be greater than or equal to selling price.');
        return;
      }
    } else {
      if (form.variants.length === 0) {
        alert('Please add at least one variant.');
        return;
      }
      for (const v of form.variants) {
        if (!v.price || Number(v.price) < 0) {
          alert('All variants must have a valid price.');
          return;
        }
        if (v.discountPrice !== '' && Number(v.discountPrice) >= Number(v.price)) {
          alert('Discount amount cannot be greater than or equal to price in variants.');
          return;
        }
      }
    }

    try {
      setSaving(true);
      const payload = {
        ...form,
        categoryName: form.categoryName || form.productType || 'General',
        sku: form.sku || undefined,
        sellingPrice: Number(form.sellingPrice) || 0,
        discountPrice: form.discountPrice === '' ? undefined : Number(form.discountPrice),
        stock: Number(form.stock) || 0,
        lowStockThreshold: Number(form.lowStockThreshold) || 0,
        image: form.image || undefined,
        variants: form.hasVariants ? form.variants.map((v) => ({
          sku: v.sku,
          attributes: v.attributes,
          price: Number(v.price) || 0,
          discountPrice: v.discountPrice === '' ? undefined : Number(v.discountPrice),
          stock: Number(v.stock) || 0
        })) : []
      };
      if (editing) {
        await api.put(`/store/admin/products/${editing._id}`, payload);
      } else {
        await api.post('/store/admin/products', payload);
      }
      setModalOpen(false);
      loadProducts();
      loadCategories();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = async (p: any) => {
    if (!window.confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/store/admin/products/${p._id}`);
      loadProducts();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete product');
    }
  };

  const addVariantRow = () => {
    setForm({
      ...form,
      variants: [...form.variants, { sku: '', attributes: {}, price: form.sellingPrice || '', discountPrice: form.discountPrice || '', stock: '' }]
    });
  };

  const updateVariant = (index: number, field: string, value: any) => {
    const newVariants = [...form.variants];
    newVariants[index][field] = value;
    setForm({ ...form, variants: newVariants });
  };

  const removeVariant = (index: number) => {
    const newVariants = [...form.variants];
    newVariants.splice(index, 1);
    setForm({ ...form, variants: newVariants });
  };

  const inputCls = 'w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-xs text-[#111827] focus:border-[#FDBA74] outline-none';

  const typeConfig = PRODUCT_TYPE_CONFIG[form.productType] || PRODUCT_TYPE_CONFIG['Other'];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#111827] tracking-tight">Products</h1>
          <p className="text-[#64748B] mt-1">Add, edit and manage your gym store products.</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#EA580C] to-[#C2410C] text-[#FFFFFF] font-bold font-bold rounded-xl shadow-lg shadow-orange-500/15 hover:opacity-90 transition-opacity">
          <Plus size={18} /> Add Product
        </button>
      </div>

      <div className="flex flex-col lg:flex-row flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-9 pr-4 py-2 text-sm text-[#111827] focus:border-[#FDBA74] outline-none"
          />
          <Search className="absolute left-3 top-2.5 text-[#64748B]" size={16} />
        </div>
        <select value={filterProductType} onChange={(e) => setFilterProductType(e.target.value)} className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-sm text-[#111827] focus:border-[#FDBA74] outline-none lg:w-48">
          <option value="all">All Types</option>
          {Object.keys(PRODUCT_TYPE_CONFIG).map(type => (
            <option key={type} value={type}>{type}</option>
          ))}
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-sm text-[#111827] focus:border-[#FDBA74] outline-none lg:w-48">
          <option value="all">All Categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-sm text-[#111827] focus:border-[#FDBA74] outline-none lg:w-40">
          <option value="all">All Status</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
        <select value={inventory} onChange={(e) => setInventory(e.target.value)} className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-sm text-[#111827] focus:border-[#FDBA74] outline-none lg:w-48">
          <option value="all">All Inventory</option>
          <option value="inStock">In Stock</option>
          <option value="outOfStock">Out of Stock</option>
          <option value="lowStock">Low Stock</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-24"><Loader2 className="animate-spin text-[#EA580C]" size={40} /></div>
      ) : products.length === 0 ? (
        <div className="text-center py-16 bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl flex flex-col items-center justify-center p-8">
          <div className="w-16 h-16 rounded-full bg-[#F8FAFC] flex items-center justify-center mb-4 text-[#EA580C]">
            <Package size={36} />
          </div>
          <h3 className="text-xl font-bold text-[#111827] mb-2">No Products in Store</h3>
          <p className="text-[#64748B] font-medium max-w-md mb-6">
            You haven't added any products to your gym store yet, or no products match the current filters.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <button onClick={openCreate} className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#EA580C] to-[#C2410C] text-[#FFFFFF] font-bold font-bold rounded-xl shadow-lg shadow-orange-500/15 hover:opacity-90 transition-opacity">
              <Plus size={18} /> Add First Product
            </button>
            {(search || category !== 'all' || status !== 'all' || inventory !== 'all' || filterProductType !== 'all') && (
              <button onClick={() => { setSearch(''); setCategory('all'); setStatus('all'); setInventory('all'); setFilterProductType('all'); }} className="px-4 py-2.5 bg-[#F8FAFC] text-[#64748B] rounded-xl font-bold hover:bg-gray-200 transition-colors">
                Clear Filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {products.map((p) => {
            let totalStock = Number(p?.stock) || 0;
            let originalPrice = Number(p?.sellingPrice) || 0;
            let discountAmt = Number(p?.discountPrice) || 0;
            let displayPrice = Math.max(0, originalPrice - discountAmt);
            let hasDiscount = discountAmt > 0 && originalPrice > discountAmt;

            if (p.hasVariants && Array.isArray(p.variants) && p.variants.length > 0) {
               totalStock = p.variants.reduce((acc: number, v: any) => acc + (Number(v?.stock) || 0), 0);
               const minVariant = p.variants.reduce((prev: any, curr: any) => {
                  const prevDisplay = (Number(prev?.price) || 0) - (Number(prev?.discountPrice) || 0);
                  const currDisplay = (Number(curr?.price) || 0) - (Number(curr?.discountPrice) || 0);
                  return currDisplay < prevDisplay ? curr : prev;
               }, p.variants[0]);
               
               if (minVariant) {
                 const vPrice = Number(minVariant?.price) || 0;
                 const vDiscount = Number(minVariant?.discountPrice) || 0;
                 displayPrice = Math.max(0, vPrice - vDiscount);
                 originalPrice = vPrice;
                 hasDiscount = vDiscount > 0 && vPrice > vDiscount;
               }
            }

            const lowThreshold = Number(p.lowStockThreshold) || 5;
            const isLow = totalStock > 0 && totalStock <= lowThreshold;
            const discountPercent = (hasDiscount && originalPrice > 0) 
              ? Math.max(1, Math.round(((originalPrice - displayPrice) / originalPrice) * 100)) 
              : 0;

            return (
              <div key={p._id} className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl overflow-hidden hover:shadow-md transition-shadow flex flex-col">
                <div className="h-40 bg-[#F8FAFC] relative">
                  {p.image ? (
                    <img src={resolveWebMediaUrl(p.image)} alt={p.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#EA580C]/30"><ImageIcon size={48} /></div>
                  )}
                  <span className={`absolute top-2 left-2 px-2.5 py-1 rounded-full text-xs font-bold ${
                    totalStock <= 0 ? 'bg-red-100 text-red-700' : isLow ? 'bg-amber-100 text-amber-700' : 'bg-[#FFF7ED] text-[#9A3412]'
                  }`}>
                    {totalStock <= 0 ? 'Out of stock' : isLow ? `Low (${totalStock})` : `In stock (${totalStock})`}
                  </span>
                  {hasDiscount && discountPercent > 0 && (
                    <span className="absolute top-2 right-2 px-2.5 py-1 rounded-full text-xs font-bold bg-[#C2410C] text-white font-bold">
                      {discountPercent}% off
                    </span>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-[#EA580C] uppercase tracking-wide">{p.productType || p.categoryName || 'Product'}</span>
                    <span className={`text-xs font-bold ${p.status === 'Active' ? 'text-green-600' : 'text-[#64748B]'}`}>{p.status || 'Active'}</span>
                  </div>
                  <h3 className="font-bold text-[#111827] truncate">{p.name}</h3>
                  {p.brand && <p className="text-xs text-[#64748B]">{p.brand}</p>}
                  
                  <div className="mt-2 flex items-center gap-2">
                    {p.hasVariants ? (
                       <>
                         <span className="text-lg font-black text-[#EA580C]">From ₹{displayPrice.toLocaleString('en-IN')}</span>
                         {hasDiscount && originalPrice > 0 && (
                           <span className="text-sm text-[#64748B] line-through">₹{originalPrice.toLocaleString('en-IN')}</span>
                         )}
                       </>
                    ) : (
                       <>
                         <span className="text-lg font-black text-[#EA580C]">₹{displayPrice.toLocaleString('en-IN')}</span>
                         {hasDiscount && originalPrice > 0 && (
                           <span className="text-sm text-[#64748B] line-through">₹{originalPrice.toLocaleString('en-IN')}</span>
                         )}
                       </>
                    )}
                  </div>
                  <div className="mt-3 text-xs text-[#64748B] grid grid-cols-2 gap-1">
                    <span>Channels: {p.availability || 'Both'}</span>
                    <span>Fulfil: {p.fulfilmentType || 'Gym Pickup'}</span>
                  </div>
                  {p.hasVariants && (
                    <div className="mt-2 text-xs font-bold text-[#9A3412]">
                      {(p.variants?.length || 0)} Variants Available
                    </div>
                  )}
                  <div className="mt-4 flex gap-2 pt-3 border-t border-[#F8FAFC]">
                    <button onClick={() => openEdit(p)} className="flex-1 px-3 py-1.5 bg-[#F8FAFC] text-[#EA580C] rounded-lg hover:bg-[#FFF7ED] transition-colors text-xs font-bold flex items-center justify-center gap-1">
                      <Pencil size={13} /> Edit
                    </button>
                    <button onClick={() => deleteProduct(p)} className="px-3 py-1.5 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors text-xs font-bold flex items-center justify-center gap-1">
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto">
          <div className="bg-[#FFFFFF] rounded-2xl max-w-4xl w-full p-6 shadow-2xl relative mt-24 mb-8">
            <button onClick={() => setModalOpen(false)} className="absolute top-4 right-4 text-[#64748B] hover:text-[#111827] transition-colors">
              <X size={20} />
            </button>
            <h2 className="text-xl font-bold text-[#111827] mb-5">{editing ? 'Edit Product' : 'Add Product'}</h2>

            <div className="space-y-6">
              {/* PRODUCT INFORMATION */}
              <div>
                <h3 className="text-xs font-bold text-[#EA580C] uppercase tracking-wider mb-3">Product Information</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-1 block">Product Type *</label>
                    <select value={form.productType} onChange={(e) => setForm({ ...form, productType: e.target.value, attributes: {}, variants: [], hasVariants: false })} className={inputCls}>
                      {Object.keys(PRODUCT_TYPE_CONFIG).map(type => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-1 block">Product Name *</label>
                    <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} placeholder="e.g., Whey Protein 1kg" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-1 block">Brand</label>
                    <input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className={inputCls} placeholder="e.g., MuscleBlaze" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-1 block">Description</label>
                    <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={`${inputCls} resize-none`} rows={2} placeholder="Product description shown to members" />
                  </div>
                </div>
              </div>

              {/* PRODUCT DETAILS (DYNAMIC) */}
              {typeConfig.fields.length > 0 && (
                <div className="pt-4 border-t border-[#E2E8F0]">
                  <h3 className="text-xs font-bold text-[#EA580C] uppercase tracking-wider mb-3">Product Details</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {typeConfig.fields.map(field => (
                      <div key={field.name}>
                        <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-1 block">{field.label}</label>
                        {field.type === 'select' ? (
                          <select value={form.attributes[field.name] || ''} onChange={(e) => setForm({ ...form, attributes: { ...form.attributes, [field.name]: e.target.value } })} className={inputCls}>
                            <option value="">Select {field.label}</option>
                            {field.options?.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                          </select>
                        ) : (
                          <input type={field.type} value={form.attributes[field.name] || ''} onChange={(e) => setForm({ ...form, attributes: { ...form.attributes, [field.name]: e.target.value } })} className={inputCls} placeholder={field.placeholder || ''} />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* VARIANTS OR PRICING */}
              {typeConfig.variantFields.length > 0 && (
                <div className="pt-4 border-t border-[#E2E8F0]">
                  <label className="flex items-center gap-2 cursor-pointer w-max">
                    <input type="checkbox" checked={form.hasVariants} onChange={(e) => {
                      setForm({ ...form, hasVariants: e.target.checked });
                    }} className="accent-[#F97316] w-4 h-4 rounded" />
                    <span className="text-sm font-bold text-[#111827]">This product has multiple options/variants</span>
                  </label>
                </div>
              )}

              {form.hasVariants ? (
                <div className="pt-4 border-t border-[#E2E8F0]">
                  <div className="flex justify-between items-center mb-3">
                     <h3 className="text-xs font-bold text-[#EA580C] uppercase tracking-wider">Variants</h3>
                     <button onClick={addVariantRow} type="button" className="px-3 py-1.5 bg-[#F8FAFC] text-[#EA580C] rounded-lg hover:bg-[#FFF7ED] text-xs font-bold flex items-center gap-1"><Plus size={14}/> Add Variant</button>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
                    <table className="w-full text-left text-xs whitespace-nowrap">
                      <thead className="bg-[#F8FAFC] text-[#64748B]">
                        <tr>
                          {typeConfig.variantFields.map(f => <th key={f.name} className="p-2 font-semibold">{f.label}</th>)}
                          <th className="p-2 font-semibold">Price (₹)</th>
                          <th className="p-2 font-semibold">Discount Amount (₹)</th>
                          <th className="p-2 font-semibold">Stock</th>
                          <th className="p-2 font-semibold"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {form.variants.length === 0 ? (
                           <tr>
                             <td colSpan={typeConfig.variantFields.length + 4} className="p-4 text-center text-[#64748B]">No variants added. Click "Add Variant" to create one.</td>
                           </tr>
                        ) : (
                          form.variants.map((v, idx) => (
                             <tr key={idx} className="border-t border-[#E2E8F0]">
                                {typeConfig.variantFields.map(f => (
                                   <td key={f.name} className="p-2">
                                     <input value={v.attributes[f.name] || ''} onChange={(e) => updateVariant(idx, 'attributes', { ...v.attributes, [f.name]: e.target.value })} className="w-full border border-[#E2E8F0] rounded px-2 py-1.5 text-xs outline-none focus:border-[#FDBA74] min-w-[100px]" placeholder={f.placeholder} />
                                   </td>
                                ))}
                                <td className="p-2"><input type="number" min={0} value={v.price} onKeyDown={(e) => { if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault(); }} onChange={(e) => updateVariant(idx, 'price', e.target.value)} className="w-full border border-[#E2E8F0] rounded px-2 py-1.5 text-xs w-20" placeholder="0" /></td>
                                <td className="p-2">
                                  <input 
                                    type="number" 
                                    min={0}
                                    step={1}
                                    value={v.discountPrice} 
                                    onKeyDown={(e) => {
                                      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown' && e.key !== 'Tab') {
                                        e.preventDefault();
                                      }
                                    }}
                                    onPaste={(e) => e.preventDefault()}
                                    onChange={(e) => updateVariant(idx, 'discountPrice', e.target.value)} 
                                    className="w-full border border-[#E2E8F0] rounded px-2 py-1.5 text-xs w-20 cursor-default select-none" 
                                    placeholder="0" 
                                  />
                                </td>
                                <td className="p-2"><input type="number" min={0} value={v.stock} onKeyDown={(e) => { if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault(); }} onChange={(e) => updateVariant(idx, 'stock', e.target.value.replace(/[^0-9]/g, ''))} className="w-full border border-[#E2E8F0] rounded px-2 py-1.5 text-xs w-20" placeholder="0" /></td>
                                <td className="p-2 text-center"><button type="button" onClick={() => removeVariant(idx)} className="text-[#9A3412] hover:text-red-700 bg-red-50 p-1.5 rounded"><Trash2 size={14}/></button></td>
                             </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="pt-4 border-t border-[#E2E8F0]">
                  <h3 className="text-xs font-bold text-[#EA580C] uppercase tracking-wider mb-3">Pricing & Inventory</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-1 block">Selling Price (₹) *</label>
                      <input 
                        type="number" 
                        min={0} 
                        value={form.sellingPrice} 
                        onKeyDown={(e) => { if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault(); }}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9]/g, '');
                          if (val.length > 8) return;
                          setForm({ ...form, sellingPrice: val });
                        }} 
                        className={inputCls} 
                        placeholder="0" 
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-1 block">Discount Amount (₹)</label>
                      <input 
                        type="number" 
                        min={0} 
                        step={1}
                        value={form.discountPrice} 
                        onKeyDown={(e) => {
                          // Disable manual typing: only allow arrow navigation keys
                          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown' && e.key !== 'Tab') {
                            e.preventDefault();
                          }
                        }}
                        onPaste={(e) => e.preventDefault()}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '') {
                            setForm({ ...form, discountPrice: '' });
                            return;
                          }
                          const num = Math.max(0, Math.floor(Number(val)));
                          if (form.sellingPrice && num >= Number(form.sellingPrice)) {
                            setForm({ ...form, discountPrice: String(Math.max(0, Number(form.sellingPrice) - 1)) });
                          } else {
                            setForm({ ...form, discountPrice: String(num) });
                          }
                        }} 
                        className={`${inputCls} cursor-default select-none`} 
                        placeholder="0 (Use arrow buttons)" 
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-1 block">Stock Quantity *</label>
                      <input 
                        type="number" 
                        min={0} 
                        value={form.stock} 
                        placeholder="0"
                        onKeyDown={(e) => { if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault(); }}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9]/g, '');
                          if (val.length > 7) return;
                          setForm({ ...form, stock: val });
                        }} 
                        className={inputCls} 
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-1 block">Low Stock Alert At</label>
                      <input 
                        type="number" 
                        min={0} 
                        value={form.lowStockThreshold} 
                        placeholder="0"
                        onKeyDown={(e) => { if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault(); }}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9]/g, '');
                          if (val.length > 7) return;
                          setForm({ ...form, lowStockThreshold: val });
                        }} 
                        className={inputCls} 
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* SALES SETTINGS */}
              <div className="pt-4 border-t border-[#E2E8F0]">
                <h3 className="text-xs font-bold text-[#EA580C] uppercase tracking-wider mb-3">Sales Settings</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-1 block">Status</label>
                    <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputCls}>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-1 block">Sell Online</label>
                    <select value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value })} className={inputCls}>
                      <option value="Both">Both Online & In-Gym</option>
                      <option value="Online">Online Only</option>
                      <option value="Offline">In-Gym Only</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-1 block">Fulfilment</label>
                    <select value={form.fulfilmentType} onChange={(e) => setForm({ ...form, fulfilmentType: e.target.value })} className={inputCls}>
                      <option value="Gym Pickup">Gym Pickup</option>
                      <option value="Delivery">Delivery</option>
                      <option value="Both">Pickup & Delivery</option>
                    </select>
                  </div>
                </div>
              </div>
              
              <div className="pt-4 border-t border-[#E2E8F0]">
                <h3 className="text-xs font-bold text-[#EA580C] uppercase tracking-wider mb-3">Product Image</h3>
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-xl border border-[#E2E8F0] overflow-hidden bg-[#F8FAFC] flex items-center justify-center shrink-0">
                    {previewUrl ? (
                      <img src={previewUrl} alt="preview" className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon className="text-[#EA580C]/30" size={24} />
                    )}
                  </div>
                  <div className="flex-1 flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      {uploadingImg ? (
                        <Loader2 className="animate-spin text-[#EA580C]" size={16} />
                      ) : (
                        <label className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs font-bold text-[#EA580C] cursor-pointer hover:bg-[#E2E8F0] transition-colors">
                          <Upload size={14} /> Upload Image
                          <input type="file" accept="image/*" className="hidden" onChange={onFileUpload} />
                        </label>
                      )}
                    </div>
                    <input value={form.image} onChange={(e) => { setForm({ ...form, image: e.target.value }); setPreviewUrl(e.target.value); }} className={inputCls} placeholder="or paste an image URL" />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 flex gap-3">
              <button onClick={() => setModalOpen(false)} className="flex-1 py-3 bg-[#F8FAFC] text-[#64748B] text-sm font-bold rounded-xl hover:bg-gray-200 transition-colors">
                Cancel
              </button>
              <button onClick={saveProduct} disabled={saving} className="flex-1 py-3 bg-gradient-to-r from-[#EA580C] to-[#C2410C] text-[#FFFFFF] font-bold text-sm font-bold rounded-xl shadow-lg shadow-orange-500/15 hover:opacity-90 transition-opacity flex items-center justify-center gap-2">
                {saving ? <Loader2 className="animate-spin" size={18} /> : <RefreshCw size={18} />}
                {editing ? 'Update Product' : 'Create Product'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GymStoreProducts;