import React, { useState, useEffect, useRef } from 'react';
import { 
  Upload, 
  Sparkles, 
  Image as ImageIcon, 
  Layers, 
  Moon, 
  Sun, 
  Trash2, 
  Download,
  Loader2,
  Wand2,
  Users
} from 'lucide-react';

const App = () => {
  // --- States ---
  const [theme, setTheme] = useState('light');
  const [activeTab, setActiveTab] = useState('product-maker'); // 'product-maker', 'merge', 'prewed'
  const [images, setImages] = useState([]); // General array for merge
  const [prewedWoman, setPrewedWoman] = useState(null); // Specific for prewed
  const [prewedMan, setPrewedMan] = useState(null); // Specific for prewed
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [resultImage, setResultImage] = useState(null);
  const [error, setError] = useState(null);

  // --- Constants ---
  const apiKey = ""; 
  const MODEL_IMAGE_PREVIEW = "gemini-2.5-flash-image-preview";
  const MODEL_TEXT = "gemini-2.5-flash-preview-09-2025";

  // --- Effects ---
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // --- Helpers ---
  const handleImageUpload = (e, target = null) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      if (activeTab === 'prewed') {
        if (target === 'woman') setPrewedWoman(reader.result);
        if (target === 'man') setPrewedMan(reader.result);
      } else {
        const maxFiles = activeTab === 'product-maker' ? 1 : 4;
        if (images.length + 1 > maxFiles) {
          alert(`Maksimal ${maxFiles} foto untuk fitur ini.`);
          return;
        }
        setImages(prev => [...prev, reader.result]);
      }
    };
    reader.readAsDataURL(files[0]);
  };

  const removeImage = (index) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const toggleTheme = () => setTheme(prev => prev === 'light' ? 'dark' : 'light');

  const resetState = (newTab) => {
    setActiveTab(newTab);
    setImages([]);
    setPrewedWoman(null);
    setPrewedMan(null);
    setResultImage(null);
    setPrompt('');
    setError(null);
  };

  // --- API Functions ---
  const generateAutoPrompt = async () => {
    const sourceImage = activeTab === 'prewed' ? prewedWoman : images[0];
    if (!sourceImage) return;

    setIsGenerating(true);
    try {
      const base64Data = sourceImage.split(',')[1];
      const systemText = activeTab === 'prewed' 
        ? "Berikan deskripsi gaya foto prewedding profesional (misal: tema adat, internasional, atau outdoor luxury) berdasarkan subjek ini. Jawab hanya dengan prompt dalam bahasa Inggris."
        : "Berikan deskripsi singkat dan prompt profesional untuk membuat foto produk ini terlihat seperti iklan studio kelas atas. Jawab hanya dengan prompt dalam bahasa Inggris.";

      const payload = {
        contents: [{
          parts: [
            { text: systemText },
            { inlineData: { mimeType: "image/png", data: base64Data } }
          ]
        }]
      };

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL_TEXT}:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      const generatedPrompt = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (generatedPrompt) setPrompt(generatedPrompt.trim());
    } catch (err) {
      setError("Gagal membuat prompt otomatis.");
    } finally {
      setIsGenerating(false);
    }
  };

  const processAI = async () => {
    const hasImages = activeTab === 'prewed' ? (prewedWoman && prewedMan) : (images.length > 0);
    if (!hasImages) return;

    setIsGenerating(true);
    setError(null);

    try {
      let finalPrompt = prompt;
      let inputImages = [];

      if (activeTab === 'product-maker') {
        finalPrompt = `Transform this product into a professional marketing photo. ${prompt}. High resolution, studio lighting, clean background.`;
        inputImages = [images[0]];
      } else if (activeTab === 'merge') {
        finalPrompt = `Merge these ${images.length} images into one creative composition: ${prompt}. Seamless blending.`;
        inputImages = images;
      } else if (activeTab === 'prewed') {
        finalPrompt = `Create a professional high-end pre-wedding photography featuring these two people. Style: ${prompt || 'elegant cinematic outdoor'}. Ensure both people are posed naturally together as a couple. Ultra realistic, 8k, romantic lighting.`;
        inputImages = [prewedWoman, prewedMan];
      }

      const parts = [{ text: finalPrompt }];
      inputImages.forEach(img => {
        parts.push({
          inlineData: {
            mimeType: "image/png",
            data: img.split(',')[1]
          }
        });
      });

      const payload = {
        contents: [{ parts }],
        generationConfig: { responseModalities: ['TEXT', 'IMAGE'] }
      };

      const fetchWithRetry = async (retries = 0) => {
        try {
          const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL_IMAGE_PREVIEW}:generateContent?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (!response.ok) throw new Error('API Error');
          return await response.json();
        } catch (err) {
          if (retries < 5) {
            const delay = Math.pow(2, retries) * 1000;
            await new Promise(res => setTimeout(res, delay));
            return fetchWithRetry(retries + 1);
          }
          throw err;
        }
      };

      const result = await fetchWithRetry();
      const base64Image = result.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
      
      if (base64Image) {
        setResultImage(`data:image/png;base64,${base64Image}`);
      } else {
        throw new Error("Tidak ada gambar yang dihasilkan.");
      }
    } catch (err) {
      setError("Terjadi kesalahan saat memproses gambar. Silakan coba lagi.");
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadResult = () => {
    if (!resultImage) return;
    const link = document.createElement('a');
    link.href = resultImage;
    link.download = `ai-editor-${activeTab}-${Date.now()}.png`;
    link.click();
  };

  return (
    <div className="min-h-screen transition-colors duration-300 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans">
      
      {/* Navbar */}
      <nav className="sticky top-0 z-50 backdrop-blur-md bg-white/70 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white shadow-lg">
              <Sparkles size={24} />
            </div>
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-blue-400 dark:from-blue-400 dark:to-blue-200">
              AI Editor Pro
            </h1>
          </div>
          <button onClick={toggleTheme} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
            {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
          </button>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 py-8">
        
        {/* Tab Switcher */}
        <div className="flex p-1 bg-slate-200 dark:bg-slate-800 rounded-2xl w-full max-w-xl mx-auto mb-10 shadow-inner overflow-x-auto">
          {[
            { id: 'product-maker', icon: <ImageIcon size={18} />, label: 'Product Maker' },
            { id: 'merge', icon: <Layers size={18} />, label: 'Image Merge' },
            { id: 'prewed', icon: <Users size={18} />, label: 'Foto Prewed' }
          ].map((tab) => (
            <button 
              key={tab.id}
              onClick={() => resetState(tab.id)}
              className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl transition-all whitespace-nowrap ${activeTab === tab.id ? 'bg-white dark:bg-slate-700 shadow-sm text-blue-600 dark:text-blue-300 font-semibold' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid lg:grid-cols-2 gap-8 items-start">
          
          {/* Left Side: Upload & Controls */}
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl shadow-blue-500/5">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Upload size={20} className="text-blue-500" />
                {activeTab === 'prewed' ? 'Unggah Foto Mempelai' : 'Unggah Foto'}
              </h2>
              
              {activeTab === 'prewed' ? (
                <div className="grid grid-cols-2 gap-4 mb-4">
                  {/* Woman Upload */}
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-slate-500 text-center">Mempelai Wanita</p>
                    {prewedWoman ? (
                      <div className="relative group aspect-[3/4] rounded-2xl overflow-hidden border-2 border-pink-100 dark:border-pink-900/30">
                        <img src={prewedWoman} alt="wanita" className="w-full h-full object-cover" />
                        <button onClick={() => setPrewedWoman(null)} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-full shadow-lg"><Trash2 size={14} /></button>
                      </div>
                    ) : (
                      <label className="aspect-[3/4] rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-pink-400 hover:bg-pink-50/30 dark:hover:bg-pink-900/10 transition-all group">
                        <Upload size={24} className="text-slate-400 group-hover:text-pink-500" />
                        <span className="text-[10px] text-slate-400 uppercase tracking-wider font-bold">Upload Wanita</span>
                        <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'woman')} />
                      </label>
                    )}
                  </div>
                  {/* Man Upload */}
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-slate-500 text-center">Mempelai Pria</p>
                    {prewedMan ? (
                      <div className="relative group aspect-[3/4] rounded-2xl overflow-hidden border-2 border-blue-100 dark:border-blue-900/30">
                        <img src={prewedMan} alt="pria" className="w-full h-full object-cover" />
                        <button onClick={() => setPrewedMan(null)} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-full shadow-lg"><Trash2 size={14} /></button>
                      </div>
                    ) : (
                      <label className="aspect-[3/4] rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 dark:hover:bg-blue-900/10 transition-all group">
                        <Upload size={24} className="text-slate-400 group-hover:text-blue-500" />
                        <span className="text-[10px] text-slate-400 uppercase tracking-wider font-bold">Upload Pria</span>
                        <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'man')} />
                      </label>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 mb-4">
                  {images.map((img, idx) => (
                    <div key={idx} className="relative group aspect-square rounded-2xl overflow-hidden border-2 border-slate-100 dark:border-slate-800">
                      <img src={img} alt="upload" className="w-full h-full object-cover" />
                      <button onClick={() => removeImage(idx)} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-full shadow-lg"><Trash2 size={14} /></button>
                    </div>
                  ))}
                  {(activeTab === 'product-maker' ? images.length < 1 : images.length < 4) && (
                    <label className="aspect-square rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-900/10 transition-all group">
                      <Upload size={24} className="text-slate-400 group-hover:text-blue-500" />
                      <span className="text-xs text-slate-400">Pilih Foto</span>
                      <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} multiple={activeTab === 'merge'} />
                    </label>
                  )}
                </div>
              )}

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-500">Instruksi AI (Tema/Gaya)</label>
                  {(activeTab === 'product-maker' && images.length > 0) || (activeTab === 'prewed' && prewedWoman) ? (
                    <button onClick={generateAutoPrompt} disabled={isGenerating} className="text-xs flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50">
                      <Wand2 size={12} />
                      Ide Tema Otomatis
                    </button>
                  ) : null}
                </div>
                <textarea 
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={
                    activeTab === 'prewed' 
                    ? "Contoh: Tema adat Jawa klasik di dalam keraton, atau Modern Wedding di Paris..." 
                    : activeTab === 'product-maker' 
                    ? "Contoh: Di atas meja kayu minimalis..." 
                    : "Instruksi penggabungan..."
                  }
                  className="w-full h-32 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm resize-none"
                />
              </div>

              <button 
                onClick={processAI}
                disabled={isGenerating || (activeTab === 'prewed' ? (!prewedWoman || !prewedMan) : images.length === 0)}
                className="w-full mt-6 py-4 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600 text-white font-bold shadow-lg shadow-blue-500/25 transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isGenerating ? (
                  <><Loader2 className="animate-spin" size={20} /> Memproses...</>
                ) : (
                  <><Sparkles size={20} /> Buat Foto {activeTab === 'prewed' ? 'Prewed' : ''}</>
                )}
              </button>
            </div>
          </div>

          {/* Right Side: Result Area */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl shadow-blue-500/5 min-h-[550px] flex flex-col items-center justify-center relative overflow-hidden">
            {!resultImage && !isGenerating && (
              <div className="text-center space-y-4">
                <div className="w-20 h-20 mx-auto rounded-full bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-300">
                  {activeTab === 'prewed' ? <Users size={40} /> : <ImageIcon size={40} />}
                </div>
                <div>
                  <h3 className="text-lg font-medium">Hasil Preview</h3>
                  <p className="text-sm text-slate-400 max-w-[250px] mx-auto mt-2">
                    {activeTab === 'prewed' ? 'Upload foto kedua mempelai untuk melihat hasil prewedding impian.' : 'Hasil editan AI akan muncul di sini.'}
                  </p>
                </div>
              </div>
            )}

            {isGenerating && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm z-10">
                <div className="relative">
                  <div className="w-24 h-24 rounded-full border-4 border-blue-100 dark:border-blue-900 border-t-blue-500 animate-spin"></div>
                  <Sparkles className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-blue-500" size={32} />
                </div>
                <p className="mt-6 text-blue-600 dark:text-blue-400 font-medium animate-pulse">Menyatukan momen indah...</p>
              </div>
            )}

            {resultImage && (
              <div className="w-full h-full flex flex-col animate-in fade-in zoom-in duration-500">
                <div className="relative flex-1 rounded-2xl overflow-hidden shadow-2xl bg-slate-100 dark:bg-black/20">
                  <img src={resultImage} alt="AI Result" className="w-full h-full object-contain" />
                </div>
                <div className="mt-6 flex gap-4">
                  <button onClick={downloadResult} className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold hover:opacity-90 transition-all">
                    <Download size={18} /> Simpan Foto
                  </button>
                  <button onClick={() => { setResultImage(null); }} className="px-6 py-3 rounded-xl border border-slate-200 dark:border-slate-700 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-all">
                    Edit Ulang
                  </button>
                </div>
              </div>
            )}
          </div>

        </div>
      </main>

      <footer className="max-w-6xl mx-auto px-4 py-12 text-center border-t border-slate-100 dark:border-slate-900 mt-12">
        <p className="text-sm text-slate-400">
          Ditenagai oleh <span className="text-blue-500 font-semibold italic">Nano Banana Build By Itsbad</span> • Profesional AI Photography
        </p>
      </footer>
    </div>
  );
};

export default App;
