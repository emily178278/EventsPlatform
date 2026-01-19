import { useState, useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { ArrowLeft, Upload, Plus, Trash2, Link as LinkIcon, X, Music, Play, Pause } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function EventFormPage() {
  const navigate = useNavigate();
  const { eventId } = useParams();
  const isEditing = !!eventId;
  const fileInputRef = useRef(null);
  const audioInputRef = useRef(null);
  const audioPlayerRef = useRef(null);

  const [loading, setLoading] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);
  const [audioPreview, setAudioPreview] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    date: "",
    time: "",
    location: { title: "", subtitle: "" },
    password: "",
    couple_names: "",
    invitation_image: "",
    background_music: "",
    congratulations_message: "¡Gracias por confirmar tu asistencia! Los esperamos con mucha ilusión.",
    decline_message: "Lamentamos que no puedas acompañarnos. ¡Te enviamos un abrazo y nuestros mejores deseos!",
    registry: []
  });

  useEffect(() => {
    if (isEditing) {
      fetchEvent();
    }
  }, [eventId]);

  const fetchEvent = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API}/events/${eventId}`);
      const event = response.data;
      setFormData({
        name: event.name || "",
        date: event.date || "",
        time: event.time || "",
        location: event.location || { title: "", subtitle: "" },
        password: "", // Don't show existing password
        couple_names: event.couple_names || "",
        invitation_image: event.invitation_image || "",
        background_music: event.background_music || "",
        congratulations_message: event.congratulations_message || "",
        decline_message: event.decline_message || "",
        registry: event.registry || []
      });
      if (event.invitation_image) {
        setImagePreview(event.invitation_image);
      }
      if (event.background_music) {
        setAudioPreview(event.background_music);
      }
    } catch (error) {
      toast.error("Error al cargar el evento");
      navigate("/");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name.startsWith("location.")) {
      const locationField = name.split(".")[1];
      setFormData(prev => ({
        ...prev,
        location: { ...prev.location, [locationField]: value }
      }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        toast.error("La imagen no debe superar 10MB");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
        setFormData(prev => ({ ...prev, invitation_image: reader.result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAudioUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 15 * 1024 * 1024) {
        toast.error("El archivo de audio no debe superar 15MB");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setAudioPreview(reader.result);
        setFormData(prev => ({ ...prev, background_music: reader.result }));
        toast.success("Música cargada correctamente");
      };
      reader.readAsDataURL(file);
    }
  };

  const togglePlayPause = () => {
    if (audioPlayerRef.current) {
      if (isPlaying) {
        audioPlayerRef.current.pause();
      } else {
        audioPlayerRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const removeAudio = () => {
    setAudioPreview(null);
    setFormData(prev => ({ ...prev, background_music: "" }));
    setIsPlaying(false);
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
    }
  };

  const addRegistryItem = () => {
    setFormData(prev => ({
      ...prev,
      registry: [...prev.registry, { id: Date.now().toString(), name: "", url: "", description: "" }]
    }));
  };

  const updateRegistryItem = (index, field, value) => {
    const newRegistry = [...formData.registry];
    newRegistry[index] = { ...newRegistry[index], [field]: value };
    setFormData(prev => ({ ...prev, registry: newRegistry }));
  };

  const removeRegistryItem = (index) => {
    setFormData(prev => ({
      ...prev,
      registry: prev.registry.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name || !formData.date || !formData.time) {
      toast.error("Por favor completa los campos requeridos");
      return;
    }

    if (!isEditing && !formData.password) {
      toast.error("La contraseña es requerida para crear un evento");
      return;
    }

    setLoading(true);
    try {
      const payload = { ...formData };
      
      // If editing and no new password provided, don't include it
      if (isEditing && !formData.password) {
        delete payload.password;
      }

      if (isEditing) {
        await axios.put(`${API}/events/${eventId}`, payload);
        toast.success("Evento actualizado exitosamente");
      } else {
        await axios.post(`${API}/events`, payload);
        toast.success("Evento creado exitosamente");
      }
      navigate("/");
    } catch (error) {
      toast.error(isEditing ? "Error al actualizar el evento" : "Error al crear el evento");
    } finally {
      setLoading(false);
    }
  };

  if (loading && isEditing) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-stone-900"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF9]">
      {/* Header */}
      <header className="border-b border-stone-200 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 py-6 flex items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            data-testid="back-btn"
            onClick={() => navigate("/")}
            className="rounded-full"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Volver
          </Button>
          <h1 className="text-2xl font-serif text-stone-900">
            {isEditing ? "Editar Evento" : "Nuevo Evento"}
          </h1>
        </div>
      </header>

      {/* Form */}
      <main className="max-w-4xl mx-auto px-6 py-12">
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Basic Info */}
          <Card className="rounded-2xl border-stone-100 shadow-sm">
            <CardHeader>
              <CardTitle className="font-serif text-xl">Información del Evento</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-sm font-medium text-stone-600 uppercase tracking-wide">
                    Nombre del Evento *
                  </Label>
                  <Input
                    id="name"
                    name="name"
                    data-testid="event-name-input"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Ej: Boda de María y Juan"
                    className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="couple_names" className="text-sm font-medium text-stone-600 uppercase tracking-wide">
                    Nombres de los Novios
                  </Label>
                  <Input
                    id="couple_names"
                    name="couple_names"
                    data-testid="couple-names-input"
                    value={formData.couple_names}
                    onChange={handleChange}
                    placeholder="Ej: María & Juan"
                    className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="date" className="text-sm font-medium text-stone-600 uppercase tracking-wide">
                    Fecha *
                  </Label>
                  <Input
                    id="date"
                    name="date"
                    type="date"
                    data-testid="event-date-input"
                    value={formData.date}
                    onChange={handleChange}
                    className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="time" className="text-sm font-medium text-stone-600 uppercase tracking-wide">
                    Hora *
                  </Label>
                  <Input
                    id="time"
                    name="time"
                    type="time"
                    data-testid="event-time-input"
                    value={formData.time}
                    onChange={handleChange}
                    className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-sm font-medium text-stone-600 uppercase tracking-wide">
                  Contraseña del Evento {!isEditing && "*"}
                </Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  data-testid="event-password-input"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder={isEditing ? "Dejar vacío para mantener la actual" : "Contraseña para proteger el evento"}
                  className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400"
                  required={!isEditing}
                />
                <p className="text-xs text-stone-500">
                  Esta contraseña protege el acceso al panel de administración del evento.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Location */}
          <Card className="rounded-2xl border-stone-100 shadow-sm">
            <CardHeader>
              <CardTitle className="font-serif text-xl">Ubicación</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="location.title" className="text-sm font-medium text-stone-600 uppercase tracking-wide">
                  Título de la Ubicación
                </Label>
                <Input
                  id="location.title"
                  name="location.title"
                  data-testid="location-title-input"
                  value={formData.location.title}
                  onChange={handleChange}
                  placeholder="Ej: Hacienda San Miguel"
                  className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="location.subtitle" className="text-sm font-medium text-stone-600 uppercase tracking-wide">
                  Dirección / Detalles
                </Label>
                <Textarea
                  id="location.subtitle"
                  name="location.subtitle"
                  data-testid="location-subtitle-input"
                  value={formData.location.subtitle}
                  onChange={handleChange}
                  placeholder="Ej: Av. Principal #123, Ciudad, Estado"
                  className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400 min-h-[80px]"
                />
              </div>
            </CardContent>
          </Card>

          {/* Invitation Image */}
          <Card className="rounded-2xl border-stone-100 shadow-sm">
            <CardHeader>
              <CardTitle className="font-serif text-xl">Diseño de Invitación</CardTitle>
            </CardHeader>
            <CardContent>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImageUpload}
                accept="image/*"
                className="hidden"
              />
              
              {imagePreview ? (
                <div className="relative">
                  <img
                    src={imagePreview}
                    alt="Vista previa de la invitación"
                    className="w-full max-h-[400px] object-contain rounded-xl border border-stone-200"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    data-testid="remove-image-btn"
                    className="absolute top-4 right-4 rounded-full bg-white/80 backdrop-blur"
                    onClick={() => {
                      setImagePreview(null);
                      setFormData(prev => ({ ...prev, invitation_image: "" }));
                    }}
                  >
                    <X className="w-4 h-4 mr-1" />
                    Quitar
                  </Button>
                </div>
              ) : (
                <div
                  data-testid="upload-area"
                  className="upload-area"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="w-12 h-12 text-stone-400 mb-4" />
                  <p className="text-stone-600 font-medium mb-1">
                    Haz clic para subir tu diseño
                  </p>
                  <p className="text-sm text-stone-500">
                    Tamaño recomendado: 6628 x 4649 px
                  </p>
                  <p className="text-xs text-stone-400 mt-2">
                    PNG, JPG hasta 10MB
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Background Music */}
          <Card className="rounded-2xl border-stone-100 shadow-sm">
            <CardHeader>
              <CardTitle className="font-serif text-xl flex items-center gap-2">
                <Music className="w-5 h-5" />
                Música de Fondo
              </CardTitle>
            </CardHeader>
            <CardContent>
              <input
                type="file"
                ref={audioInputRef}
                onChange={handleAudioUpload}
                accept="audio/*"
                className="hidden"
              />
              
              {audioPreview ? (
                <div className="bg-stone-50 rounded-xl p-4">
                  <audio ref={audioPlayerRef} src={audioPreview} loop />
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        data-testid="play-pause-btn"
                        onClick={togglePlayPause}
                        className="rounded-full w-10 h-10 p-0"
                      >
                        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </Button>
                      <div>
                        <p className="text-stone-700 font-medium">Música cargada</p>
                        <p className="text-xs text-stone-500">Se reproducirá cuando los invitados abran la invitación</p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      data-testid="remove-audio-btn"
                      onClick={removeAudio}
                      className="text-red-500 hover:text-red-600 hover:bg-red-50 rounded-full"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                <div
                  data-testid="upload-audio-area"
                  className="upload-area cursor-pointer"
                  onClick={() => audioInputRef.current?.click()}
                >
                  <Music className="w-12 h-12 text-stone-400 mb-4" />
                  <p className="text-stone-600 font-medium mb-1">
                    Haz clic para subir música
                  </p>
                  <p className="text-sm text-stone-500">
                    Se reproducirá cuando abran la invitación
                  </p>
                  <p className="text-xs text-stone-400 mt-2">
                    MP3, WAV, OGG hasta 15MB
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Messages */}
          <Card className="rounded-2xl border-stone-100 shadow-sm">
            <CardHeader>
              <CardTitle className="font-serif text-xl">Mensajes de Respuesta</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="congratulations_message" className="text-sm font-medium text-stone-600 uppercase tracking-wide">
                  Mensaje al Confirmar Asistencia
                </Label>
                <Textarea
                  id="congratulations_message"
                  name="congratulations_message"
                  data-testid="confirm-message-input"
                  value={formData.congratulations_message}
                  onChange={handleChange}
                  className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400 min-h-[100px]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="decline_message" className="text-sm font-medium text-stone-600 uppercase tracking-wide">
                  Mensaje al Declinar Asistencia
                </Label>
                <Textarea
                  id="decline_message"
                  name="decline_message"
                  data-testid="decline-message-input"
                  value={formData.decline_message}
                  onChange={handleChange}
                  className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400 min-h-[100px]"
                />
              </div>
            </CardContent>
          </Card>

          {/* Registry */}
          <Card className="rounded-2xl border-stone-100 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="font-serif text-xl">Mesa de Regalos</CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="add-registry-btn"
                onClick={addRegistryItem}
                className="rounded-full"
              >
                <Plus className="w-4 h-4 mr-2" />
                Agregar
              </Button>
            </CardHeader>
            <CardContent>
              {formData.registry.length === 0 ? (
                <div className="text-center py-8 text-stone-500">
                  <LinkIcon className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p>Agrega enlaces a tu mesa de regalos</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {formData.registry.map((item, index) => (
                    <div 
                      key={item.id} 
                      className="p-4 bg-stone-50 rounded-xl space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-stone-600">
                          Tienda {index + 1}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          data-testid={`remove-registry-${index}`}
                          onClick={() => removeRegistryItem(index)}
                          className="text-red-500 hover:text-red-600 hover:bg-red-50 rounded-full h-8 w-8 p-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                      <Input
                        placeholder="Nombre de la tienda"
                        value={item.name}
                        data-testid={`registry-name-${index}`}
                        onChange={(e) => updateRegistryItem(index, "name", e.target.value)}
                        className="rounded-lg border-stone-200"
                      />
                      <Input
                        placeholder="URL del enlace"
                        value={item.url}
                        data-testid={`registry-url-${index}`}
                        onChange={(e) => updateRegistryItem(index, "url", e.target.value)}
                        className="rounded-lg border-stone-200"
                      />
                      <Input
                        placeholder="Descripción (opcional)"
                        value={item.description}
                        data-testid={`registry-desc-${index}`}
                        onChange={(e) => updateRegistryItem(index, "description", e.target.value)}
                        className="rounded-lg border-stone-200"
                      />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Submit */}
          <div className="flex justify-end gap-4 pt-4">
            <Button
              type="button"
              variant="outline"
              data-testid="cancel-btn"
              onClick={() => navigate("/")}
              className="rounded-full px-8"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              data-testid="save-event-btn"
              disabled={loading}
              className="bg-stone-900 text-white hover:bg-stone-800 rounded-full px-8 shadow-lg hover:shadow-xl transition-all"
            >
              {loading ? "Guardando..." : isEditing ? "Guardar Cambios" : "Crear Evento"}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
