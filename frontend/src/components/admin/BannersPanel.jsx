import { useEffect, useRef, useState } from 'react';
import api, { errMsg, imgUrl } from '../../services/api';
import { heroSlides } from '../../data/heroSlides.js';

const emptyBanner = () => ({
  image: '/images/hero-cars.jpg',
  line1: '',
  line2: '',
  line3: '',
  subtitle: '',
  tagline: '',
  file: null,
  previewUrl: '',
});

function normalizeBanners(items) {
  const source = Array.isArray(items) && items.length ? items : heroSlides;
  return source.map((banner) => ({
    image: banner.image || '/images/hero-cars.jpg',
    line1: banner.line1 || '',
    line2: banner.line2 || '',
    line3: banner.line3 || '',
    subtitle: banner.subtitle || '',
    tagline: banner.tagline || '',
    file: null,
    previewUrl: '',
  }));
}

export default function BannersPanel() {
  const [banners, setBanners] = useState([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(null);
  const previewUrls = useRef(new Set());

  useEffect(() => {
    api.get('/public/site-config')
      .then((response) => setBanners(normalizeBanners(response.data.config?.banners)))
      .catch((error) => setMessage({ type: 'danger', text: errMsg(error) }))
      .finally(() => setLoading(false));
    return () => {
      previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
      previewUrls.current.clear();
    };
  }, []);

  const updateBanner = (index, key, value) => {
    setBanners((current) => current.map((banner, itemIndex) => (
      itemIndex === index ? { ...banner, [key]: value } : banner
    )));
  };

  const releasePreview = (banner) => {
    if (!banner.previewUrl) return;
    URL.revokeObjectURL(banner.previewUrl);
    previewUrls.current.delete(banner.previewUrl);
  };

  const chooseImage = (index, file) => {
    releasePreview(banners[index]);
    const previewUrl = file ? URL.createObjectURL(file) : '';
    if (previewUrl) previewUrls.current.add(previewUrl);
    setBanners((current) => current.map((banner, itemIndex) => {
      if (itemIndex !== index) return banner;
      if (!file) return { ...banner, file: null, previewUrl: '' };
      return { ...banner, file, previewUrl };
    }));
    setMessage(null);
  };

  const setImageUrl = (index, image) => {
    releasePreview(banners[index]);
    setBanners((current) => current.map((banner, itemIndex) => {
      if (itemIndex !== index) return banner;
      return { ...banner, image, file: null, previewUrl: '' };
    }));
    setMessage(null);
  };

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const formData = new FormData();
      const fileIndexes = [];
      banners.forEach((banner, index) => {
        if (banner.file) {
          formData.append('images', banner.file);
          fileIndexes.push(index);
        }
      });
      formData.append('fileIndexes', JSON.stringify(fileIndexes));
      formData.append('banners', JSON.stringify(banners.map(({ image, line1, line2, line3, subtitle, tagline }) => (
        { image, line1, line2, line3, subtitle, tagline }
      ))));

      const response = await api.put('/admin/site-config/banners', formData);
      banners.forEach(releasePreview);
      setBanners(normalizeBanners(response.data.config.banners));
      setMessage({ type: 'success', text: 'Homepage banners saved successfully.' });
    } catch (error) {
      setMessage({ type: 'danger', text: errMsg(error) });
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="text-muted">Loading homepage banners…</div>;
  if (!banners.length) return <div className="alert alert-danger">{message?.text || 'Could not load homepage banners.'}</div>;

  return (
    <form onSubmit={save}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h2 className="h5 mb-1">Homepage Banners</h2>
          <p className="small text-muted mb-0">Manage the slides shown in the homepage hero carousel.</p>
        </div>
        <button type="button" className="btn btn-outline-primary" disabled={busy||banners.length >= 5} onClick={() => setBanners((items) => [...items, emptyBanner()])}>
          Add slide
        </button>
      </div>
      {message&&<div className={`alert alert-${message.type} py-2`} role="status">{message.text}</div>}
      <div className="alert alert-info py-2 small">
        Uploads use Cloudinary when configured. Without Cloudinary, files use temporary server disk storage; use an HTTPS image URL for persistent banners on Render.
      </div>
      <div className="d-grid gap-3">
        {banners.map((banner, index) => (
          <section className="panel" key={`banner-${index}`}>
            <fieldset disabled={busy} className="border-0 p-0 m-0">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h3 className="h6 mb-0">Slide {index + 1}</h3>
              <button type="button" className="btn btn-sm btn-outline-danger" disabled={banners.length <= 1} onClick={() => {
                releasePreview(banner);
                setBanners((items) => items.filter((_, itemIndex) => itemIndex !== index));
              }}>Remove slide</button>
            </div>
            <div className="ratio ratio-16x9 rounded overflow-hidden bg-light mb-3">
              <img src={banner.previewUrl || imgUrl(banner.image) || '/images/hero-cars.svg'} alt={`Homepage banner ${index + 1} preview`} className="w-100 h-100" style={{ objectFit: 'cover' }} />
            </div>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label" htmlFor={`banner-file-${index}`}>Upload new image</label>
                <input id={`banner-file-${index}`} type="file" accept="image/jpeg,image/png,image/webp" className="form-control" onChange={(event) => chooseImage(index, event.target.files?.[0] || null)} />
                <div className="form-text">JPG, PNG, or WEBP; maximum 5 MB.</div>
              </div>
              <div className="col-md-6">
                <label className="form-label" htmlFor={`banner-url-${index}`}>Image URL</label>
                <input id={`banner-url-${index}`} type="text" inputMode="url" className="form-control" value={banner.image} onChange={(event) => setImageUrl(index, event.target.value)} placeholder="https://example.com/banner.jpg" />
              </div>
              <div className="col-md-6">
                <label className="form-label" htmlFor={`banner-line1-${index}`}>Headline line 1</label>
                <input id={`banner-line1-${index}`} className="form-control" required value={banner.line1} onChange={(event) => updateBanner(index, 'line1', event.target.value)} />
              </div>
              <div className="col-md-6">
                <label className="form-label" htmlFor={`banner-line2-${index}`}>Headline line 2</label>
                <input id={`banner-line2-${index}`} className="form-control" value={banner.line2} onChange={(event) => updateBanner(index, 'line2', event.target.value)} />
              </div>
              <div className="col-md-6">
                <label className="form-label" htmlFor={`banner-line3-${index}`}>Blue highlight text</label>
                <input id={`banner-line3-${index}`} className="form-control" value={banner.line3} onChange={(event) => updateBanner(index, 'line3', event.target.value)} />
              </div>
              <div className="col-md-6">
                <label className="form-label" htmlFor={`banner-tagline-${index}`}>Tagline</label>
                <input id={`banner-tagline-${index}`} className="form-control" value={banner.tagline} onChange={(event) => updateBanner(index, 'tagline', event.target.value)} />
              </div>
              <div className="col-12">
                <label className="form-label" htmlFor={`banner-description-${index}`}>Description</label>
                <textarea id={`banner-description-${index}`} className="form-control" rows="3" value={banner.subtitle} onChange={(event) => updateBanner(index, 'subtitle', event.target.value)} />
              </div>
            </div>
            </fieldset>
          </section>
        ))}
      </div>
      <button type="submit" className="btn btn-ps mt-3" disabled={busy}>
        {busy ? 'Saving…' : 'Save changes'}
      </button>
    </form>
  );
}
