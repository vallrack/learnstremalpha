'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { 
  Plus, 
  Trash2, 
  Loader2, 
  Search, 
  Mic2,
  Play,
  Download,
  Lock,
  Unlock,
  Video,
  Upload,
  X,
  Music4,
  Wand2,
  Sparkles,
  Edit,
  Image as ImageIcon,
  Link as LinkIcon
} from 'lucide-react';
import Image from 'next/image';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { 
  useCollection, 
  useFirestore, 
  useUser, 
  useDoc, 
  useMemoFirebase, 
  addDocumentNonBlocking, 
  updateDocumentNonBlocking, 
  deleteDocumentNonBlocking 
} from '@/firebase';
import { collection, serverTimestamp, doc, getDoc, setDoc } from 'firebase/firestore';
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { formatPrice } from '@/lib/currency';
import { robustJSONParse } from '@/lib/robust-parse';

export default function AdminPodcastsClient() {
  const router = useRouter();
  const { user } = useUser();
  const db = useFirestore();
  const { toast } = useToast();
  
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewPodcast, setPreviewPodcast] = useState<any | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [duration, setDuration] = useState('');
  const [isFree, setIsFree] = useState(true);
  const [price, setPrice] = useState('0');
  const [currency, setCurrency] = useState('COP');
  const [category, setCategory] = useState('Tecnología');
  const [sourceType, setSourceType] = useState<'url' | 'youtube' | 'anchor' | 'drive'>('url');

  // AI State
  const [aiPrompt, setAiPrompt] = useState('');
  const [isAIGenerating, setIsAIGenerating] = useState(false);

  // Image upload
  const [uploadingImage, setUploadingImage] = useState(false);

  const profileRef = useMemoFirebase(() => {
    if (!db || !user?.uid) return null;
    return doc(db, 'users', user.uid);
  }, [db, user?.uid]);
  const { data: profile } = useDoc(profileRef);
  const isAdmin = profile?.role === 'admin' || user?.email === 'demo@learnstream.ai';

  const podcastsQuery = useMemoFirebase(() => {
    if (!db || !isAdmin) return null;
    return collection(db, 'podcasts');
  }, [db, isAdmin]);
  const { data: podcasts, isLoading: isPodcastsLoading } = useCollection(podcastsQuery);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setAudioUrl('');
    setVideoUrl('');
    setThumbnailUrl('');
    setDuration('');
    setIsFree(true);
    setPrice('0');
    setCurrency('COP');
    setCategory('Tecnología');
    setSourceType('url');
    setAiPrompt('');
    setUploadingImage(false);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db || !user) return;

    const podcastData: any = {
      title,
      description,
      thumbnailUrl,
      duration,
      category,
      sourceType,
      isFree,
      price: !isFree ? parseFloat(price) || 0 : 0,
      currency,
      updatedAt: serverTimestamp(),
    };

    try {
      const pId = editingId || doc(collection(db, 'podcasts')).id;
      const podcastRef = doc(db, 'podcasts', pId);
      
      // Guardar metadata pública
      await setDoc(podcastRef, {
        ...podcastData,
        instructorId: user.uid,
        instructorName: profile?.displayName || user.displayName || 'Admin',
        // Si es gratis, guardamos la URL en el principal para facilidad de acceso
        ...(isFree ? { audioUrl, videoUrl } : { audioUrl: "", videoUrl: "" }),
        hasAudio: !!audioUrl,
        hasVideo: !!videoUrl,
        ...(editingId ? {} : { createdAt: serverTimestamp() })
      }, { merge: true });
      
      // Guardar contenido privado (URLS) en subcolección protegida
      const premiumRef = doc(db, 'podcasts', pId, 'premium', 'data');
      await setDoc(premiumRef, { 
        audioUrl, 
        videoUrl,
        updatedAt: serverTimestamp() 
      }, { merge: true });

      setIsDialogOpen(false);
      resetForm();
      router.refresh();
      toast({ title: editingId ? "Podcast actualizado" : "Podcast publicado", description: "La arquitectura de seguridad ha sido aplicada." });
    } catch (err: any) {
      console.error("Error saving podcast:", err);
      toast({ title: "Error al guardar", description: err.message, variant: "destructive" });
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 450;
        let width = img.width;
        let height = img.height;

        if (width > MAX_WIDTH) { height = Math.round(height * MAX_WIDTH / width); width = MAX_WIDTH; }
        if (height > MAX_HEIGHT) { width = Math.round(width * MAX_HEIGHT / height); height = MAX_HEIGHT; }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/webp', 0.8);
        setThumbnailUrl(dataUrl);
        setUploadingImage(false);
      };
      img.onerror = () => setUploadingImage(false);
      img.src = event.target?.result as string;
    };
    reader.onerror = () => setUploadingImage(false);
    reader.readAsDataURL(file);
  };

  const handleUrlChange = (val: string) => {
    let finalUrl = val;
    if (val.includes('drive.google.com')) {
      const dMatch = val.match(/\/d\/([a-zA-Z0-9-_]+)/);
      const idMatch = val.match(/[?&]id=([a-zA-Z0-9-_]+)/);
      const driveId = (dMatch && dMatch[1]) || (idMatch && idMatch[1]);
      if (driveId) {
        finalUrl = `https://drive.google.com/uc?export=view&id=${driveId}`;
      }
    }
    setThumbnailUrl(finalUrl);
  };

  const handleAudioUrlChange = (val: string) => {
    let finalUrl = val;
    if (val.includes('drive.google.com')) {
      const dMatch = val.match(/\/d\/([a-zA-Z0-9-_]+)/);
      const idMatch = val.match(/[?&]id=([a-zA-Z0-9-_]+)/);
      const driveId = (dMatch && dMatch[1]) || (idMatch && idMatch[1]);
      if (driveId) {
        finalUrl = `https://drive.google.com/file/d/${driveId}/view`;
      }
    }
    setAudioUrl(finalUrl);
  };

  const handleEdit = async (podcast: any) => {
    setEditingId(podcast.id);
    setTitle(podcast.title || '');
    setDescription(podcast.description || '');
    setThumbnailUrl(podcast.thumbnailUrl || '');
    setDuration(podcast.duration || '');
    setIsFree(podcast.isFree ?? true);
    setPrice(podcast.price?.toString() || '0');
    setCurrency(podcast.currency || 'COP');
    setCategory(podcast.category || 'Tecnología');
    setSourceType(podcast.sourceType || 'url');

    // Cargar URLs privadas desde la subcolección
    if (db) {
      try {
        const premiumRef = doc(db, 'podcasts', podcast.id, 'premium', 'data');
        const snap = await getDoc(premiumRef);
        if (snap.exists()) {
          const pData = snap.data();
          setAudioUrl(pData.audioUrl || '');
          setVideoUrl(pData.videoUrl || '');
        } else {
          // Fallback a campos legacy
          setAudioUrl(podcast.audioUrl || '');
          setVideoUrl(podcast.videoUrl || '');
        }
      } catch (err) {
        console.error("Error loading podcast premium data:", err);
      }
    }
    
    setIsDialogOpen(true);
  };



  const handleGenerateAIPodcast = async () => {
    if (!aiPrompt.trim()) {
      toast({ title: "Falta temática", description: "Escribe de qué tratará el podcast para que el Genio IA trabaje.", variant: "destructive" });
      return;
    }
    
    setIsAIGenerating(true);
    try {
      const prompt = `Actúa como un experto productor de podcasts educativos. Me diste la temática: "${aiPrompt}".
      Genera los metadatos para este nuevo episodio de podcast.
      Retorna ÚNICAMENTE un objeto JSON con la siguiente estructura y nada más:
      {
        "title": "Un título extremadamente atractivo y SEO-optimizado",
        "description": "Una descripción persuasiva de 2 a 3 párrafos que invite a escucharlo. Usa emojis.",
        "category": "Debe ser EXACTAMENTE una de estas opciones: 'Tecnología', 'Carrera', 'Englishtech', 'Mentalidad'",
        "duration": "Una duración estimada razonable (ej: '45 min', '1 hora', '30 min')"
      }
      DEBES escapar TODAS las comillas dobles internas usando \\" para no romper el JSON.
      Usa \\n para los saltos de línea, nunca saltos reales de línea.
      Todo en ESPAÑOL LATINO.`;

      const token = user ? await user.getIdToken() : '';
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ prompt, provider: 'auto' }) // Usa la lógica unificada
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      const resultData = robustJSONParse(data.result);
      
      if (resultData.title) setTitle(resultData.title);
      if (resultData.description) setDescription(resultData.description);
      if (resultData.category && ['Tecnología', 'Carrera', 'Englishtech', 'Mentalidad', 'Entrevista', 'Inglés Tech'].includes(resultData.category)) {
          setCategory(resultData.category); // Map specific options if needed, but the prompt restricts it.
      }
      if (resultData.duration) setDuration(resultData.duration);
      
      toast({ title: "¡Magia Completada! 🎙️✨", description: "El Genio IA ha llenado tu formulario." });
      setAiPrompt('');
    } catch (error) {
      console.error(error);
      toast({ title: "Error del Genio", description: "No se pudo generar la predicción. Intenta de nuevo.", variant: "destructive" });
    } finally {
      setIsAIGenerating(false);
    }
  };

  const getEmbedUrl = (url: string, type: string) => {
    if (!url) return '';
    if (type === 'youtube') {
        const videoId = url.split('v=')[1]?.split('&')[0] || url.split('be/')[1]?.split('?')[0];
        return `https://www.youtube.com/embed/${videoId}`;
    }
    if (type === 'anchor' || url.includes('spotify.com') || url.includes('anchor.fm')) {
        if (url.includes('embed')) return url;
        // Spotify: open.spotify.com/episode/... -> open.spotify.com/embed/episode/...
        // Anchor: anchor.fm/.../episodes/... -> anchor.fm/.../embed/episodes/...
        return url
            .replace('open.spotify.com/episode/', 'open.spotify.com/embed/episode/')
            .replace('/episodes/', '/embed/episodes/');
    }
    if (type === 'drive' || url.includes('drive.google.com')) {
        let embedUrl = url;
        if (url.includes('/view')) embedUrl = url.replace(/\/view.*$/, '/preview');
        else if (url.includes('uc?export=download&id=')) {
            const id = url.split('id=')[1]?.split('&')[0];
            embedUrl = `https://drive.google.com/file/d/${id}/preview`;
        } else if (!url.endsWith('/preview')) {
            embedUrl = url.split('?')[0].replace(/\/$/, '') + '/preview';
        }
        return embedUrl;
    }
    return url;
  };

  if (!isAdmin && !isPodcastsLoading) return <div className="p-20 text-center">No tienes permiso para acceder.</div>;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />
      
      <main className="max-w-7xl mx-auto px-6 py-12">
        <header className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-12">
          <div>
            <h1 className="text-4xl font-headline font-bold mb-2 flex items-center gap-3 text-slate-900">
              <Mic2 className="h-8 w-8 text-primary" />
              Gestión de Podcasts
            </h1>
            <p className="text-muted-foreground font-medium">Sube episodios, configura el acceso premium y gestiona tu contenido de audio.</p>
          </div>
          
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            setIsDialogOpen(open);
            if (!open) resetForm();
          }}>
            <DialogTrigger asChild>
              <Button className="rounded-xl h-11 gap-2 shadow-lg shadow-primary/10">
                <Plus className="h-4 w-4" />
                Nuevo Episodio
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[700px] rounded-[2.5rem] max-h-[90vh] overflow-y-auto">
              <form onSubmit={handleFormSubmit}>
                <DialogHeader>
                  <DialogTitle className="text-2xl font-headline">{editingId ? 'Editar Episodio' : 'Nuevo Episodio'}</DialogTitle>
                  <DialogDescription>Configura los detalles del podcast y el archivo de origen.</DialogDescription>
                </DialogHeader>
                
                <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-orange-100 rounded-2xl p-6 mt-6 mb-2 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-8 opacity-5">
                       <Wand2 className="w-32 h-32 text-orange-500 transform group-hover:rotate-12 transition-transform duration-500" />
                    </div>
                    <div className="flex flex-col md:flex-row gap-4 relative z-10">
                        <div className="flex-1 space-y-2">
                           <Label className="font-bold text-orange-900 flex items-center gap-2">
                               <Sparkles className="h-4 w-4 text-orange-500" />
                               Genio IA de Podcasts
                           </Label>
                           <Input 
                               value={aiPrompt} 
                               onChange={(e) => setAiPrompt(e.target.value)} 
                               placeholder="Ej: Podcast sobre los fundamentos de GraphQL en 2026..." 
                               className="bg-white/60 border-orange-200"
                           />
                           <p className="text-[10px] text-orange-600/80 font-medium">
                               Describe la temática y el Genio redactará un título SEO y portada.
                           </p>
                        </div>
                        <Button 
                            type="button" 
                            disabled={isAIGenerating || !aiPrompt.trim()}
                            onClick={handleGenerateAIPodcast}
                            className="h-11 md:mt-6 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-lg shadow-orange-500/20 rounded-xl"
                        >
                            {isAIGenerating ? (
                                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generando Magia...</>
                            ) : (
                                <><Wand2 className="mr-2 h-4 w-4" /> Autocompletar Formulario</>
                            )}
                        </Button>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-6 py-4">
                  <div className="grid gap-2">
                    <Label className="font-bold">Título del Episodio</Label>
                    <Input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Ej: Episodio 1: El futuro de la IA" className="rounded-xl h-11" />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label className="font-bold">Categoría</Label>
                      <Select value={category} onValueChange={setCategory}>
                        <SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Tecnología">Tecnología</SelectItem>
                          <SelectItem value="Carrera">Carrera</SelectItem>
                          <SelectItem value="Entrevista">Entrevista</SelectItem>
                          <SelectItem value="Englishtech">Englishtech (Inglés Tech)</SelectItem>
                          <SelectItem value="Mentalidad">Mentalidad</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label className="font-bold">Duración (Estimada)</Label>
                      <Input value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="Ej: 45 min" className="rounded-xl h-11" />
                    </div>
                  </div>

                  <div className="grid gap-2 mb-6">
                    <Label className="font-bold">Portada / Miniatura</Label>
                    <div className="relative group">
                        <div className={`aspect-video rounded-2xl border-2 border-dashed flex flex-col items-center justify-center overflow-hidden transition-colors ${thumbnailUrl ? 'border-primary/20 bg-primary/5' : 'border-slate-200 bg-slate-50'}`}>
                        {uploadingImage ? (
                            <div className="flex flex-col items-center gap-3 text-primary">
                            <Loader2 className="h-8 w-8 animate-spin" />
                            <p className="text-xs font-bold">Comprimiendo...</p>
                            </div>
                        ) : thumbnailUrl ? (
                            <>
                            <Image 
                                src={thumbnailUrl} 
                                alt="Preview" 
                                fill 
                                className="object-cover" 
                                unoptimized={thumbnailUrl.startsWith('data:') || thumbnailUrl.includes('drive.google.com')} 
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                <Label htmlFor="podcast-image" className="cursor-pointer bg-white text-slate-900 px-4 py-2 rounded-xl text-xs font-bold hover:bg-slate-100 flex items-center gap-2">
                                <Upload className="h-3 w-3" /> Cambiar
                                </Label>
                                <Button variant="destructive" size="sm" type="button" className="rounded-xl h-8 px-3" onClick={() => setThumbnailUrl('')}>
                                <X className="h-3 w-3" />
                                </Button>
                            </div>
                            </>
                        ) : (
                            <div className="flex flex-col items-center gap-2 p-6 text-center">
                            <div className="bg-white p-3 rounded-2xl shadow-sm"><ImageIcon className="h-6 w-6 text-slate-400" /></div>
                            <div>
                                <p className="text-xs font-bold text-slate-600">Sube imagen o pega URL</p>
                                <p className="text-[10px] text-muted-foreground">Formato 16:9 recomendado</p>
                            </div>
                            <Label htmlFor="podcast-image" className="mt-2 cursor-pointer bg-primary text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-primary/90">
                                Subir Archivo
                            </Label>
                            </div>
                        )}
                        </div>
                        <input id="podcast-image" type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
                    </div>
                    
                    <div className="flex flex-col gap-2 mt-2">
                        <div className="relative">
                        <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                        <Input 
                            placeholder="O pega URL de Internet o Google Drive..." 
                            value={thumbnailUrl.startsWith('data:') ? '' : thumbnailUrl}
                            onChange={(e) => handleUrlChange(e.target.value)}
                            className="rounded-xl h-9 text-[10px] pl-8 bg-slate-50"
                        />
                        </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="grid gap-2">
                        <Label className="font-bold">Fuente de Contenido</Label>
                        <Select value={sourceType} onValueChange={(v: any) => setSourceType(v)}>
                            <SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="url">Enlace Directo (.mp3, .wav)</SelectItem>
                                <SelectItem value="youtube">YouTube (Video / Audio)</SelectItem>
                                <SelectItem value="anchor">Spotify / Anchor (Embed)</SelectItem>
                                <SelectItem value="drive">Google Drive (Embed)</SelectItem>
                            </SelectContent>
                        </Select>
                        <p className="text-[10px] text-muted-foreground px-1 italic">
                          💡 Tip: Si tienes un archivo propio, súbelo a Google Drive o Dropbox y pega el link compartido en "Enlace Directo".
                        </p>
                    </div>
                    <div className="grid gap-2 pt-2">
                        <Label className="font-bold">
                            {sourceType === 'youtube' ? 'Link de YouTube' : 
                             sourceType === 'anchor' ? 'Link de Anchor/Spotify' : 
                             sourceType === 'drive' ? 'Link de Google Drive' : 'Enlace Directo'}
                        </Label>
                        <div className="flex flex-col gap-4">
                            <Input 
                                value={audioUrl} 
                                onChange={(e) => handleAudioUrlChange(e.target.value)} 
                                placeholder={
                                    sourceType === 'youtube' ? "https://youtube.com/watch?v=..." : 
                                    sourceType === 'anchor' ? "https://podcasters.spotify.com/..." : 
                                    sourceType === 'drive' ? "https://drive.google.com/file/d/.../view" : 
                                    "Pega el enlace del audio"
                                } 
                                className="rounded-xl h-11" 
                            />

                            {sourceType === 'youtube' && audioUrl.includes('watch') && (
                                <div className="text-[10px] text-amber-600 font-bold bg-amber-50 p-2 rounded-lg border border-amber-100">
                                    Nota: Usaremos este video para el reproductor embebido.
                                </div>
                            )}
                        </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label className="font-bold">Enlace de Video (Opcional)</Label>
                      <Input value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="YouTube, Loom..." className="rounded-xl h-11" />
                    </div>
                    <div className="grid gap-2">
                      <Label className="font-bold">URL Miniatura (Opcional)</Label>
                      <Input value={thumbnailUrl} onChange={(e) => setThumbnailUrl(e.target.value)} placeholder="URL de imagen..." className="rounded-xl h-11" />
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-slate-50 border rounded-2xl">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${isFree ? 'bg-emerald-100/50 text-emerald-600' : 'bg-amber-100/50 text-amber-600'}`}>
                        {isFree ? <Unlock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                      </div>
                      <div className="flex flex-col">
                        <span className="text-xs font-bold">{isFree ? 'Gratuito para escuchar' : 'Acceso Premium'}</span>
                        <span className="text-[10px] text-muted-foreground">{isFree ? 'Descarga deshabilitada para todos' : 'Requiere compra/subscripción'}</span>
                      </div>
                    </div>
                    <Switch checked={isFree} onCheckedChange={setIsFree} />
                  </div>

                  {!isFree && (
                    <div className="grid grid-cols-2 gap-4 p-4 border-2 border-primary/20 rounded-2xl bg-primary/5 animate-in fade-in slide-in-from-top-2">
                      <div className="grid gap-2">
                        <Label className="font-bold">Precio Individual</Label>
                        <Input type="number" value={price} onChange={(e) => setPrice(e.target.value)} required placeholder="Ej: 15000" className="bg-white rounded-xl" />
                      </div>
                      <div className="grid gap-2">
                        <Label className="font-bold">Moneda</Label>
                        <Select value={currency} onValueChange={setCurrency}>
                          <SelectTrigger className="bg-white rounded-xl"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="COP">COP</SelectItem>
                            <SelectItem value="USD">USD</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}

                  <div className="grid gap-2">
                    <Label className="font-bold">Descripción del Episodio</Label>
                    <Textarea value={description} onChange={(e) => setDescription(e.target.value)} required className="min-h-[100px] rounded-xl resize-none" placeholder="¿De qué trata este podcast?" />
                  </div>
                </div>
                
                <DialogFooter>
                  <Button type="submit" className="w-full rounded-2xl h-14 text-lg font-bold shadow-xl shadow-primary/20">
                    {editingId ? 'Guardar Cambios' : 'Publicar Episodio'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </header>

        <div className="bg-white rounded-[2.5rem] border shadow-sm overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50 border-none">
                <TableHead className="pl-8 h-14 font-bold text-slate-900">Episodio</TableHead>
                <TableHead className="font-bold text-slate-900">Categoría</TableHead>
                <TableHead className="font-bold text-slate-900">Acceso</TableHead>
                <TableHead className="font-bold text-slate-900 text-center">Audio</TableHead>
                <TableHead className="text-right pr-8 font-bold text-slate-900">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isPodcastsLoading ? (
                <TableRow><TableCell colSpan={5} className="h-40 text-center"><Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" /></TableCell></TableRow>
              ) : (podcasts || []).length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-60 text-center">
                    <div className="bg-slate-100 p-6 rounded-full w-fit mx-auto mb-4"><Search className="h-10 w-10 text-slate-400" /></div>
                    <p className="font-bold text-slate-600">No hay podcasts registrados</p>
                    <p className="text-sm text-slate-400 italic">Crea el primer episodio para comenzar.</p>
                  </TableCell>
                </TableRow>
              ) : (podcasts || []).map((p) => (
                <TableRow key={p.id} className="border-slate-100 hover:bg-slate-50/50 transition-colors">
                  <TableCell className="pl-8 py-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary relative overflow-hidden">
                        {p.thumbnailUrl ? <img src={p.thumbnailUrl} alt="" className="w-full h-full object-cover" /> : <Mic2 className="h-6 w-6" />}
                      </div>
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-900 text-sm leading-tight truncate max-w-[200px]">{p.title}</span>
                        <span className="text-[10px] text-slate-400">{p.duration || '00:00'}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="rounded-lg font-bold text-[10px] bg-slate-100 text-slate-600 border-none">{p.category}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                        {p.isFree ? (
                            <Badge className="bg-emerald-100 text-emerald-600 border-none hover:bg-emerald-100 font-bold text-[10px] uppercase">Gratis</Badge>
                        ) : (
                            <div className="flex flex-col gap-1">
                                <Badge className="bg-amber-100 text-amber-600 border-none hover:bg-amber-100 font-bold text-[10px] uppercase">Premium</Badge>
                                <span className="text-[10px] font-bold text-slate-400">{formatPrice(p.price, p.currency)}</span>
                            </div>
                        )}
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex justify-center gap-2">
                        {p.audioUrl || p.hasAudio ? (
                            <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8 text-emerald-500 hover:text-emerald-600 hover:bg-emerald-50"
                                onClick={async () => {
                                    if (p.audioUrl) {
                                        setPreviewPodcast(p);
                                    } else {
                                        // Si es premium y no tiene URL en el principal, la buscamos
                                        try {
                                            const premiumRef = doc(db, 'podcasts', p.id, 'premium', 'data');
                                            const snap = await getDoc(premiumRef);
                                            if (snap.exists()) {
                                                const pData = snap.data();
                                                setPreviewPodcast({ ...p, audioUrl: pData.audioUrl, videoUrl: pData.videoUrl });
                                            } else {
                                                setPreviewPodcast(p);
                                            }
                                        } catch (e) {
                                            console.error(e);
                                            setPreviewPodcast(p);
                                        }
                                    }
                                }}
                            >
                                <Play className="h-4 w-4" />
                            </Button>
                        ) : (
                            <X className="h-4 w-4 text-rose-500" />
                        )}
                        {(p.videoUrl || p.hasVideo) && <Video className="h-4 w-4 text-indigo-500" />}
                    </div>
                  </TableCell>
                  <TableCell className="text-right pr-8">
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="icon" className="rounded-lg h-9 w-9 text-slate-500 hover:text-primary hover:bg-primary/10" onClick={() => handleEdit(p)}><Edit className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="rounded-lg h-9 w-9 text-rose-500 hover:text-rose-600 hover:bg-rose-50" onClick={() => { if(confirm('¿Eliminar esta actividad permanentemente?')) { deleteDocumentNonBlocking(doc(db, 'podcasts', p.id)); router.refresh(); } }}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </main>

      {/* Preview Dialog */}
      <Dialog open={!!previewPodcast} onOpenChange={(open) => !open && setPreviewPodcast(null)}>
        <DialogContent className="sm:max-w-[600px] rounded-[2.5rem]">
            <DialogHeader>
                <DialogTitle className="text-xl font-headline flex items-center gap-2">
                    <Play className="h-5 w-5 text-primary" /> Vista Previa: {previewPodcast?.title}
                </DialogTitle>
                <DialogDescription className="sr-only">
                    Reproductor embebido de la vista previa del podcast.
                </DialogDescription>
            </DialogHeader>
            <div className="py-6 flex flex-col items-center">
                {(() => {
                    let st = previewPodcast?.sourceType || 'url';
                    const url = previewPodcast?.audioUrl?.toLowerCase() || '';
                    if (url.includes('drive.google.com')) st = 'drive';
                    else if (url.includes('youtube.com') || url.includes('youtu.be')) st = 'youtube';
                    else if (url.includes('anchor.fm') || url.includes('spotify.com')) st = 'anchor';
                    
                    if (st === 'youtube') return (
                        <div className="w-full aspect-video rounded-2xl overflow-hidden shadow-lg border">
                            <iframe 
                                src={getEmbedUrl(previewPodcast.audioUrl, 'youtube')}
                                className="w-full h-full"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                            />
                        </div>
                    );
                    
                    if (st === 'anchor') return (
                        <div className="w-full h-[161px] rounded-2xl overflow-hidden shadow-lg border">
                            <iframe 
                                src={getEmbedUrl(previewPodcast.audioUrl, 'anchor')}
                                className="w-full h-full"
                                frameBorder="0"
                                scrolling="no"
                            />
                        </div>
                    );

                    if (st === 'drive') return (
                        <div className="w-full aspect-video rounded-2xl overflow-hidden shadow-lg border">
                            <iframe 
                                src={getEmbedUrl(previewPodcast.audioUrl, 'drive')}
                                className="w-full h-full"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                            />
                        </div>
                    );
                    
                    return (
                        <div className="w-full bg-slate-50 p-8 rounded-3xl border-2 border-dashed border-slate-200 flex flex-col items-center gap-6">
                            <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center text-primary">
                                <Mic2 className="h-10 w-10 text-primary" />
                            </div>
                            <audio controls src={previewPodcast?.audioUrl} className="w-full" />
                            <p className="text-xs text-muted-foreground font-medium italic">Reproductor simple de administración</p>
                        </div>
                    );
                })()}
                
                <div className="mt-8 grid grid-cols-2 w-full gap-4">
                    <div className="p-4 bg-slate-50 rounded-2xl border">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Fuente</p>
                        <Badge className="font-bold text-[10px] uppercase">{previewPodcast?.sourceType || 'url'}</Badge>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-2xl border">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Acceso</p>
                        <Badge className={previewPodcast?.isFree ? 'bg-emerald-100 text-emerald-600 border-none' : 'bg-amber-100 text-amber-600 border-none'}>
                            {previewPodcast?.isFree ? 'GRATIS' : 'PREMIUM'}
                        </Badge>
                    </div>
                </div>
            </div>
            <DialogFooter>
                <Button variant="outline" className="rounded-xl w-full" onClick={() => setPreviewPodcast(null)}>Cerrar Previsualización</Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
