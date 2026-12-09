import { useState, useEffect, useMemo } from "react";
import type { FormEvent } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { ArrowLeftIcon } from "lucide-react";
import toast from "react-hot-toast";
import { categoriesData } from "../../assets/assets";
import Loading from "../../components/Loading";
import api, { getErrorMessage } from "../../lib/api";

type FormState = {
    name: string;
    description: string;
    price: string;
    originalPrice: string;
    image: string;
    category: string;
    unit: string;
    stock: string;
    isOrganic: boolean;
};

const emptyForm: FormState = {
    name: "",
    description: "",
    price: "",
    originalPrice: "",
    image: "",
    category: "",
    unit: "",
    stock: "",
    isOrganic: false,
};

const inputClass =
    "w-full px-4 py-2.5 rounded-lg border border-zinc-200 focus:border-app-green focus:ring-1 focus:ring-app-green outline-none transition-all";

export default function AdminProductForm() {
    const { id } = useParams();
    const navigate = useNavigate();
    const isEdit = Boolean(id);

    const [loading, setLoading] = useState(isEdit);
    const [saving, setSaving] = useState(false);
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [formData, setFormData] = useState<FormState>(emptyForm);

    // preview of the newly chosen image (released when it changes)
    const previewUrl = useMemo(() => (imageFile ? URL.createObjectURL(imageFile) : ""), [imageFile]);
    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    // edit mode: load the product from the backend
    useEffect(() => {
        if (!id) return;

        let cancelled = false;
        setLoading(true);

        api
            .get(`/products/${id}`)
            .then(({ data }) => {
                if (cancelled) return;
                setFormData({
                    name: data.name ?? "",
                    description: data.description ?? "",
                    price: String(data.price ?? ""),
                    originalPrice: data.originalPrice ? String(data.originalPrice) : "",
                    image: data.image ?? "",
                    category: data.category ?? "",
                    unit: data.unit ?? "",
                    stock: String(data.stock ?? 0),
                    isOrganic: Boolean(data.isOrganic),
                });
            })
            .catch((err) => {
                if (cancelled) return;
                toast.error(getErrorMessage(err));
                navigate("/admin/products", { replace: true });
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [id, navigate]);

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        const price = Number(formData.price);
        const originalPrice = formData.originalPrice ? Number(formData.originalPrice) : 0;
        const stock = Number(formData.stock);

        if (!imageFile && !formData.image) {
            toast.error("Please choose a product image");
            return;
        }
        if (originalPrice && originalPrice < price) {
            toast.error("Original price must be higher than the price");
            return;
        }

        setSaving(true);
        try {
            // 1. upload a new image (only if one was chosen)
            let image = formData.image;
            if (imageFile) {
                const form = new FormData();
                form.append("image", imageFile); // field name must be "image"
                const { data } = await api.post("/upload/product", form);
                image = data.url;
            }

            // 2. save the product
            const payload = {
                name: formData.name.trim(),
                description: formData.description.trim(),
                price,
                originalPrice,
                image,
                category: formData.category,
                unit: formData.unit.trim(),
                stock,
                isOrganic: formData.isOrganic,
            };

            if (isEdit) {
                await api.put(`/products/${id}`, payload);
                toast.success("Product updated");
            } else {
                await api.post("/products", payload);
                toast.success("Product created");
            }
            navigate("/admin/products");
        } catch (err) {
            toast.error(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    };

    // a product saved with a category that is not in your list still shows up
    const categoryMissing =
        formData.category !== "" && !categoriesData.some((c) => c.name === formData.category);

    return (
        <>
            <div className="bg-white rounded-2xl shadow-sm border border-app-border overflow-hidden">
                <div className="px-6 py-5 border-b border-app-border flex items-center gap-4">
                    <Link to="/admin/products" className="p-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-500 rounded-lg transition-colors">
                        <ArrowLeftIcon className="size-5" />
                    </Link>
                    <h2 className="text-xl font-semibold text-zinc-900">{isEdit ? "Edit Product" : "New Product"}</h2>
                </div>
                {loading ? (
                    <Loading />
                ) : (
                    <form onSubmit={handleSubmit} className="p-6 space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-2">Name</label>
                                <input required type="text" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className={inputClass} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-2">Category</label>
                                <select required value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })} className={`${inputClass} bg-white`}>
                                    <option value="">Select a category</option>
                                    {categoryMissing && <option value={formData.category}>{formData.category}</option>}
                                    {categoriesData.map(c => <option key={c.slug} value={c.name}>{c.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-2">Price (₹)</label>
                                <input required type="number" step="0.01" min="0" value={formData.price} onChange={e => setFormData({ ...formData, price: e.target.value })} className={inputClass} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-2">Original Price (₹) - Optional</label>
                                <input type="number" step="0.01" min="0" value={formData.originalPrice} onChange={e => setFormData({ ...formData, originalPrice: e.target.value })} className={inputClass} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-2">Unit</label>
                                <input required type="text" placeholder="e.g., kg, piece, liter" value={formData.unit} onChange={e => setFormData({ ...formData, unit: e.target.value })} className={inputClass} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-2">Stock</label>
                                <input required type="number" min="0" step="1" value={formData.stock} onChange={e => setFormData({ ...formData, stock: e.target.value })} className={inputClass} />
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-zinc-700 mb-2">Product Image (JPG, PNG or WEBP, max 4 MB)</label>
                                <div className="flex items-center gap-4">
                                    {(previewUrl || formData.image) && (
                                        <div className="size-16 rounded-lg border border-zinc-200 overflow-hidden shrink-0 bg-app-cream">
                                            <img src={previewUrl || formData.image} alt="Preview" className="w-full h-full object-cover" />
                                        </div>
                                    )}
                                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setImageFile(e.target.files?.[0] || null)} className="w-full px-4 py-2.5 rounded-lg border border-zinc-200 focus:border-app-green outline-none transition-all file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-app-orange file:text-white hover:file:bg-orange-600 cursor-pointer" />
                                </div>
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-zinc-700 mb-2">Description</label>
                                <textarea required rows={4} value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} className={`${inputClass} resize-none`} />
                            </div>
                            <div className="flex items-center gap-3">
                                <label htmlFor="isOrganic" className="text-sm font-medium text-zinc-700 cursor-pointer">Organic</label>
                                <input type="checkbox" id="isOrganic" checked={formData.isOrganic} onChange={e => setFormData({ ...formData, isOrganic: e.target.checked })} className="size-5 text-app-green rounded border-zinc-300 focus:ring-app-green cursor-pointer" />
                            </div>
                        </div>

                        <div className="pt-6 border-t border-app-border flex justify-end">
                            <button disabled={saving} type="submit" className="px-6 py-2.5 bg-app-orange text-white font-medium rounded-lg hover:bg-orange-600 transition-colors disabled:opacity-50">
                                {saving ? "Saving..." : "Save Product"}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </>
    );
}