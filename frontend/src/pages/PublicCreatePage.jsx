import { useState, useRef, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { ArrowLeft, Upload, Plus, Trash2, X, Music, Play, Pause, HelpCircle, Link as LinkIcon, Copy, CheckCircle, Mail, AlertTriangle, Globe, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const FRONTEND_URL = window.location.origin;

const DEFAULT_MESSAGES = {
  en: {
    congratulations_message: "Thank you for confirming your attendance! We look forward to celebrating with you.",
    decline_message: "We're sorry you can't make it. Wishing you all the best!",
  },
  es: {
    congratulations_message: "¡Gracias por confirmar tu asistencia! Los esperamos con mucha ilusión.",
    decline_message: "Lamentamos que no puedas acompañarnos. ¡Te enviamos un abrazo y nuestros mejores deseos!",
  },
};

const PANEL_PASSWORD = "Emilyyh56%";

export default function PublicCreatePage() {
  const navigate = useNavigate();
  const { accessToken } = useParams();
  const fileInputRef = useRef(null);
  const audioInputRef = useRef(null);
  const audioPlayerRef = useRef(null);

  const [loading, setLoading] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);
  const [audioPreview, setAudioPreview] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [createdEvent, setCreatedEvent] = useState(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  // Password gate for /create (no token)
  const [isAuthenticated, setIsAuthenticated] = useState(!!accessToken);
  const [panelPassword, setPanelPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");

  // Token validation state
  const [tokenStatus, setTokenStatus] = useState(accessToken ? "loading" : "none"); // none, loading, valid, invalid
  const [tokenError, setTokenError] = useState("");

  const [formData, setFormData] = useState({
    name: "",
    date: "",
    time: "",
    location: { title: "", subtitle: "" },
    password: "",
    creator_email: "",
    couple_names: "",
    invitation_image: "",
    background_music: "",
    language: "en",
    congratulations_message: "Thank you for confirming your attendance! We look forward to celebrating with you.",
    decline_message: "We're sorry you can't make it. Wishing you all the best!",
    registry: [],
    custom_questions: []
  });

  // Validate token on mount, or check panel auth for /create without token
  useEffect(() => {
    if (accessToken) {
      validateToken();
    } else {
      const auth = sessionStorage.getItem("panel_authenticated");
      if (auth === "true") {
        setIsAuthenticated(true);
      }
    }
  }, [accessToken]);

  const handlePanelPassword = (e) => {
    e.preventDefault();
    if (panelPassword === PANEL_PASSWORD) {
      sessionStorage.setItem("panel_authenticated", "true");
      setIsAuthenticated(true);
      setPasswordError("");
    } else {
      setPasswordError("Incorrect password");
    }
  };

  const validateToken = async () => {
    try {
      const response = await axios.get(`${API}/tokens/${accessToken}/validate`);
      if (response.data.valid) {
        setTokenStatus("valid");
        if (response.data.customer_email) {
          setFormData(prev => ({ ...prev, creator_email: response.data.customer_email }));
        }
        if (response.data.customer_name) {
          setFormData(prev => ({ ...prev, couple_names: response.data.customer_name }));
        }
      } else {
        setTokenStatus("invalid");
        setTokenError(response.data.reason || "This link is no longer valid.");
      }
    } catch {
      setTokenStatus("invalid");
      setTokenError("Could not validate this link. Please contact support.");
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
        toast.error("Image must not exceed 10MB");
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
        toast.error("Audio file must not exceed 15MB");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setAudioPreview(reader.result);
        setFormData(prev => ({ ...prev, background_music: reader.result }));
        toast.success("Music uploaded successfully");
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

  const addCustomQuestion = () => {
    setFormData(prev => ({
      ...prev,
      custom_questions: [...prev.custom_questions, { id: Date.now().toString(), question: "", required: false }]
    }));
  };

  const updateCustomQuestion = (index, field, value) => {
    const newQuestions = [...formData.custom_questions];
    newQuestions[index] = { ...newQuestions[index], [field]: value };
    setFormData(prev => ({ ...prev, custom_questions: newQuestions }));
  };

  const removeCustomQuestion = (index) => {
    setFormData(prev => ({
      ...prev,
      custom_questions: prev.custom_questions.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.date || !formData.time) {
      toast.error("Please fill in the required fields");
      return;
    }

    setLoading(true);
    try {
      const payload = { ...formData };
      if (!payload.password) {
        delete payload.password;
      }
      const response = await axios.post(`${API}/events`, payload);
      const newEvent = response.data;
      setCreatedEvent(newEvent);

      // Consume token if using one
      if (accessToken) {
        try {
          await axios.post(`${API}/tokens/${accessToken}/consume`, null, {
            params: { event_id: newEvent.id }
          });
        } catch {}
      }

      // Auto-send dashboard email if creator provided email
      if (formData.creator_email) {
        try {
          const dashboardUrl = `${FRONTEND_URL}/event/${newEvent.slug}`;
          await axios.post(`${API}/events/${newEvent.id}/send-dashboard-email`, {
            creator_email: formData.creator_email,
            dashboard_url: dashboardUrl
          });
          setEmailSent(true);
        } catch {
          // Email failed silently
        }
      }
    } catch (error) {
      toast.error("Error creating event");
    } finally {
      setLoading(false);
    }
  };

  const copyDashboardLink = async () => {
    const link = `${FRONTEND_URL}/event/${createdEvent.slug}`;
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      const textArea = document.createElement("textarea");
      textArea.value = link;
      textArea.style.position = "fixed";
      textArea.style.left = "-999999px";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try { document.execCommand('copy'); } catch {}
      document.body.removeChild(textArea);
    }
    setLinkCopied(true);
    toast.success("Link copied!");
    setTimeout(() => setLinkCopied(false), 3000);
  };

  // ============ PASSWORD GATE (no token) ============
  if (!accessToken && !isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center p-6">
        <Card className="w-full max-w-md rounded-2xl shadow-lg">
          <CardContent className="p-8">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Lock className="w-8 h-8 text-stone-600" />
              </div>
              <h1 className="text-2xl font-serif text-stone-900">Create Event</h1>
              <p className="text-stone-500 mt-2">Enter the password to continue</p>
            </div>
            <form onSubmit={handlePanelPassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="create-password">Password</Label>
                <Input
                  id="create-password"
                  type="password"
                  data-testid="create-password-input"
                  value={panelPassword}
                  onChange={(e) => setPanelPassword(e.target.value)}
                  placeholder="Enter password"
                  className="rounded-xl"
                />
                {passwordError && (
                  <p className="text-sm text-red-500">{passwordError}</p>
                )}
              </div>
              <Button
                type="submit"
                data-testid="create-password-submit"
                className="w-full bg-stone-900 text-white hover:bg-stone-800 rounded-full"
              >
                Access
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ============ TOKEN LOADING ============
  if (tokenStatus === "loading") {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-stone-900"></div>
      </div>
    );
  }

  // ============ INVALID TOKEN SCREEN ============
  if (tokenStatus === "invalid") {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center p-6">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto">
            <AlertTriangle className="w-10 h-10 text-red-500" />
          </div>
          <div className="space-y-3">
            <h1 className="text-2xl md:text-3xl font-serif text-stone-900">
              Link Not Valid
            </h1>
            <p className="text-stone-600 leading-relaxed">
              {tokenError}
            </p>
          </div>
          <Card className="rounded-2xl border-stone-100 shadow-sm text-left">
            <CardContent className="p-6">
              <p className="text-stone-600 text-sm leading-relaxed">
                If you believe this is an error, please contact us at{" "}
                <a href="mailto:contact@events.snapdigital.com.au" className="text-stone-800 underline underline-offset-2 hover:text-stone-900 transition-colors">
                  contact@events.snapdigital.com.au
                </a>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // ============ SUCCESS SCREEN ============
  if (createdEvent) {
    const dashboardUrl = `${FRONTEND_URL}/event/${createdEvent.slug}`;
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center p-6">
        <div className="max-w-lg w-full text-center space-y-8 animate-fade-in">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle className="w-10 h-10 text-green-600" />
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl md:text-4xl font-serif text-stone-900">
              Your event is ready
            </h1>
            <p className="text-stone-600 text-lg leading-relaxed">
              Your event has been successfully created.
            </p>
          </div>

          <Card className="rounded-2xl border-stone-100 shadow-sm text-left">
            <CardContent className="p-6 space-y-4">
              <p className="text-stone-700 leading-relaxed">
                This is your event dashboard — you can come back here anytime to manage your event, track RSVPs, and make updates.
              </p>

              <div className="bg-stone-50 rounded-xl p-4 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-stone-500 uppercase tracking-wider mb-1">Your event link</p>
                  <p className="text-sm text-stone-800 font-mono truncate">{dashboardUrl}</p>
                </div>
                <Button
                  data-testid="copy-dashboard-link-btn"
                  variant="outline"
                  size="sm"
                  onClick={copyDashboardLink}
                  className="rounded-full flex-shrink-0"
                >
                  {linkCopied ? <CheckCircle className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>

              <p className="text-stone-600 leading-relaxed">
                Save this link so you can easily access your event later.
              </p>

              {emailSent ? (
                <div className="flex items-center gap-2 bg-green-50 text-green-700 rounded-xl p-3">
                  <CheckCircle className="w-4 h-4 flex-shrink-0" />
                  <p className="text-sm leading-relaxed">
                    We've also sent you an email with this information to <strong>{formData.creator_email}</strong>.
                  </p>
                </div>
              ) : formData.creator_email ? (
                <p className="text-stone-500 text-sm leading-relaxed">
                  Sending confirmation email...
                </p>
              ) : null}
            </CardContent>
          </Card>

          <div className="space-y-3">
            <Button
              data-testid="go-to-dashboard-btn"
              onClick={() => navigate(`/event/${createdEvent.slug}`)}
              className="w-full bg-stone-900 text-white hover:bg-stone-800 rounded-full py-6 text-lg shadow-lg hover:shadow-xl transition-all"
            >
              Go to Event Dashboard
            </Button>

            <p className="text-sm text-stone-500 leading-relaxed">
              If you need any help, don't hesitate to contact us at{" "}
              <a href="mailto:contact@events.snapdigital.com.au" className="text-stone-700 underline underline-offset-2 hover:text-stone-900 transition-colors">
                contact@events.snapdigital.com.au
              </a>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ============ CREATE FORM ============
  return (
    <div className="min-h-screen bg-[#FAFAF9]">
      {/* Header */}
      <header className="border-b border-stone-200 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 py-6 flex items-center gap-4">
          <h1 className="text-2xl font-serif text-stone-900">
            Create Your Event
          </h1>
        </div>
      </header>

      {/* Form */}
      <main className="max-w-4xl mx-auto px-6 py-12">
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Basic Info */}
          <Card className="rounded-2xl border-stone-100 shadow-sm">
            <CardHeader>
              <CardTitle className="font-serif text-xl">Event Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-sm font-medium text-stone-600 uppercase tracking-wide">Event Name *</Label>
                  <Input id="name" name="name" data-testid="public-event-name" value={formData.name} onChange={handleChange} placeholder="e.g. Wedding John & Sarah" className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="couple_names" className="text-sm font-medium text-stone-600 uppercase tracking-wide">Host Name(s)</Label>
                  <Input id="couple_names" name="couple_names" data-testid="public-couple-names" value={formData.couple_names} onChange={handleChange} placeholder="e.g. John & Sarah" className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400" />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="creator_email" className="text-sm font-medium text-stone-600 uppercase tracking-wide">Your Email</Label>
                <Input id="creator_email" name="creator_email" type="email" data-testid="public-creator-email" value={formData.creator_email} onChange={handleChange} placeholder="your@email.com" className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400" />
                <p className="text-xs text-stone-500">We'll send you a confirmation with your event dashboard link.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="date" className="text-sm font-medium text-stone-600 uppercase tracking-wide">Date *</Label>
                  <Input id="date" name="date" type="date" data-testid="public-event-date" value={formData.date} onChange={handleChange} className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="time" className="text-sm font-medium text-stone-600 uppercase tracking-wide">Time *</Label>
                  <Input id="time" name="time" type="time" data-testid="public-event-time" value={formData.time} onChange={handleChange} className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400" required />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-sm font-medium text-stone-600 uppercase tracking-wide">Event Password</Label>
                <Input id="password" name="password" type="password" data-testid="public-event-password" value={formData.password} onChange={handleChange} placeholder="Optional - protect event access" className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400" />
                <p className="text-xs text-stone-500">Optional. If set, a password will be required to access the event admin panel.</p>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium text-stone-600 uppercase tracking-wide flex items-center gap-2">
                  <Globe className="w-4 h-4" />
                  Guest Language
                </Label>
                <Select
                  value={formData.language}
                  onValueChange={(value) => {
                    setFormData(prev => {
                      const updated = { ...prev, language: value };
                      const allDefaults = Object.values(DEFAULT_MESSAGES).map(m => m.congratulations_message);
                      if (!prev.congratulations_message || allDefaults.includes(prev.congratulations_message)) {
                        updated.congratulations_message = DEFAULT_MESSAGES[value].congratulations_message;
                      }
                      const allDeclineDefaults = Object.values(DEFAULT_MESSAGES).map(m => m.decline_message);
                      if (!prev.decline_message || allDeclineDefaults.includes(prev.decline_message)) {
                        updated.decline_message = DEFAULT_MESSAGES[value].decline_message;
                      }
                      return updated;
                    });
                  }}
                >
                  <SelectTrigger data-testid="public-language-select" className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400">
                    <SelectValue placeholder="Select language" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="es">Español</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-stone-500">
                  This sets the language for the guest invitation page, emails, and WhatsApp messages.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Location */}
          <Card className="rounded-2xl border-stone-100 shadow-sm">
            <CardHeader>
              <CardTitle className="font-serif text-xl">Location</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="location.title" className="text-sm font-medium text-stone-600 uppercase tracking-wide">Venue Name</Label>
                <Input id="location.title" name="location.title" data-testid="public-location-title" value={formData.location.title} onChange={handleChange} placeholder="e.g. The Grand Ballroom" className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="location.subtitle" className="text-sm font-medium text-stone-600 uppercase tracking-wide">Address / Details</Label>
                <Textarea id="location.subtitle" name="location.subtitle" data-testid="public-location-subtitle" value={formData.location.subtitle} onChange={handleChange} placeholder="e.g. 123 Main Street, City, State" className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400 min-h-[80px]" />
              </div>
            </CardContent>
          </Card>

          {/* Invitation Image */}
          <Card className="rounded-2xl border-stone-100 shadow-sm">
            <CardHeader>
              <CardTitle className="font-serif text-xl">Invitation Design</CardTitle>
            </CardHeader>
            <CardContent>
              <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" className="hidden" />
              {imagePreview ? (
                <div className="relative">
                  <img src={imagePreview} alt="Invitation preview" className="w-full max-h-[400px] object-contain rounded-xl border border-stone-200" />
                  <Button type="button" variant="outline" size="sm" className="absolute top-4 right-4 rounded-full bg-white/80 backdrop-blur" onClick={() => { setImagePreview(null); setFormData(prev => ({ ...prev, invitation_image: "" })); }}>
                    <X className="w-4 h-4 mr-1" /> Remove
                  </Button>
                </div>
              ) : (
                <div data-testid="public-upload-image" className="upload-area" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="w-12 h-12 text-stone-400 mb-4" />
                  <p className="text-stone-600 font-medium mb-1">Click to upload your design</p>
                  <p className="text-sm text-stone-500">
                    Recommended size: 2000 × 1400 px (landscape) or 1400 × 2000 px (portrait)
                  </p>
                  <p className="text-xs text-stone-400 mt-2">PNG, JPG up to 10MB</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Background Music */}
          <Card className="rounded-2xl border-stone-100 shadow-sm">
            <CardHeader>
              <CardTitle className="font-serif text-xl flex items-center gap-2"><Music className="w-5 h-5" /> Background Music</CardTitle>
            </CardHeader>
            <CardContent>
              <input type="file" ref={audioInputRef} onChange={handleAudioUpload} accept="audio/*" className="hidden" />
              {audioPreview ? (
                <div className="bg-stone-50 rounded-xl p-4">
                  <audio ref={audioPlayerRef} src={audioPreview} loop />
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Button type="button" variant="outline" size="sm" onClick={togglePlayPause} className="rounded-full w-10 h-10 p-0">
                        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </Button>
                      <div>
                        <p className="text-stone-700 font-medium">Music uploaded</p>
                        <p className="text-xs text-stone-500">Will play when guests open the invitation</p>
                      </div>
                    </div>
                    <Button type="button" variant="ghost" size="sm" onClick={removeAudio} className="text-red-500 hover:text-red-600 hover:bg-red-50 rounded-full">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                <div data-testid="public-upload-audio" className="upload-area cursor-pointer" onClick={() => audioInputRef.current?.click()}>
                  <Music className="w-12 h-12 text-stone-400 mb-4" />
                  <p className="text-stone-600 font-medium mb-1">Click to upload music</p>
                   <p className="text-sm text-stone-500">
                    Will play when guests open the invitation
                  </p>
                  <p className="text-xs text-stone-400 mt-2">MP3, WAV, OGG up to 15MB</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Messages */}
          <Card className="rounded-2xl border-stone-100 shadow-sm">
            <CardHeader>
              <CardTitle className="font-serif text-xl">Response Messages</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="congratulations_message" className="text-sm font-medium text-stone-600 uppercase tracking-wide">Message When Confirming Attendance</Label>
                <Textarea id="congratulations_message" name="congratulations_message" value={formData.congratulations_message} onChange={handleChange} className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400 min-h-[100px]" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="decline_message" className="text-sm font-medium text-stone-600 uppercase tracking-wide">Message When Declining</Label>
                <Textarea id="decline_message" name="decline_message" value={formData.decline_message} onChange={handleChange} className="rounded-xl border-stone-200 focus:border-stone-400 focus:ring-stone-400 min-h-[100px]" />
              </div>
            </CardContent>
          </Card>

          {/* Registry */}
          <Card className="rounded-2xl border-stone-100 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="font-serif text-xl">Gift Registry</CardTitle>
              <Button type="button" variant="outline" size="sm" onClick={addRegistryItem} className="rounded-full"><Plus className="w-4 h-4 mr-2" /> Add</Button>
            </CardHeader>
            <CardContent>
              {formData.registry.length === 0 ? (
                <div className="text-center py-8 text-stone-500">
                  <LinkIcon className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p>Add links to your gift registry</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {formData.registry.map((item, index) => (
                    <div key={item.id} className="p-4 bg-stone-50 rounded-xl space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-stone-600">Store {index + 1}</span>
                        <Button type="button" variant="ghost" size="sm" onClick={() => removeRegistryItem(index)} className="text-red-500 hover:text-red-600 hover:bg-red-50 rounded-full h-8 w-8 p-0"><Trash2 className="w-4 h-4" /></Button>
                      </div>
                      <Input placeholder="Store name" value={item.name} onChange={(e) => updateRegistryItem(index, "name", e.target.value)} className="rounded-lg border-stone-200" />
                      <Input placeholder="Link URL" value={item.url} onChange={(e) => updateRegistryItem(index, "url", e.target.value)} className="rounded-lg border-stone-200" />
                      <Input placeholder="Description (optional)" value={item.description} onChange={(e) => updateRegistryItem(index, "description", e.target.value)} className="rounded-lg border-stone-200" />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Custom Questions */}
          <Card className="rounded-2xl border-stone-100 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="font-serif text-xl flex items-center gap-2"><HelpCircle className="w-5 h-5" /> Custom Questions</CardTitle>
              <Button type="button" variant="outline" size="sm" onClick={addCustomQuestion} className="rounded-full"><Plus className="w-4 h-4 mr-2" /> Add Question</Button>
            </CardHeader>
            <CardContent>
              {formData.custom_questions.length === 0 ? (
                <div className="text-center py-8 text-stone-500">
                  <HelpCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p>Add custom questions for guests when they confirm attendance</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {formData.custom_questions.map((item, index) => (
                    <div key={item.id} className="p-4 bg-stone-50 rounded-xl space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-stone-600">Question {index + 1}</span>
                        <Button type="button" variant="ghost" size="sm" onClick={() => removeCustomQuestion(index)} className="text-red-500 hover:text-red-600 hover:bg-red-50 rounded-full h-8 w-8 p-0"><Trash2 className="w-4 h-4" /></Button>
                      </div>
                      <Input placeholder="Enter your question" value={item.question} onChange={(e) => updateCustomQuestion(index, "question", e.target.value)} className="rounded-lg border-stone-200" />
                      <div className="flex items-center gap-2">
                        <Switch checked={item.required} onCheckedChange={(checked) => updateCustomQuestion(index, "required", checked)} />
                        <Label className="text-sm text-stone-600">Required</Label>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Submit */}
          <div className="flex justify-end gap-4 pt-4">
            <Button
              type="submit"
              data-testid="public-create-event-btn"
              disabled={loading}
              className="bg-stone-900 text-white hover:bg-stone-800 rounded-full px-8 shadow-lg hover:shadow-xl transition-all"
            >
              {loading ? "Creating..." : "Create Event"}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
