import { useState, useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { 
  ArrowLeft, Users, UserCheck, UserX, Clock, Plus, Trash2, 
  Edit, Copy, Download, Upload, Filter, Search, ExternalLink,
  CheckCircle, XCircle, HelpCircle, Gift, MessageCircle, Mail, Send, Phone, AlertCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const FRONTEND_URL = window.location.origin;

export default function EventDashboard() {
  const navigate = useNavigate();
  const { eventSlug } = useParams();
  const [eventId, setEventId] = useState(null);
  const fileInputRef = useRef(null);

  const [event, setEvent] = useState(null);
  const [guests, setGuests] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const [filter, setFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOrder, setSortOrder] = useState("recent");
  const [selectedGuests, setSelectedGuests] = useState(new Set());

  const [showGuestModal, setShowGuestModal] = useState(false);
  const [editingGuest, setEditingGuest] = useState(null);
  const [guestForm, setGuestForm] = useState({ name: "", email: "", notes: "", max_guests: 1 });
  const [savingGuest, setSavingGuest] = useState(false);

  const [deleteGuestId, setDeleteGuestId] = useState(null);
  const [sendingEmail, setSendingEmail] = useState(null);
  const [sendingAll, setSendingAll] = useState(false);
  const [confirmEmailGuest, setConfirmEmailGuest] = useState(null);
  const [confirmSendAll, setConfirmSendAll] = useState(false);
  const [confirmBulkEmail, setConfirmBulkEmail] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [sendingSelected, setSendingSelected] = useState(false);
  const [deletingSelected, setDeletingSelected] = useState(false);

  useEffect(() => {
    resolveSlug();
  }, [eventSlug]);

  const resolveSlug = async () => {
    try {
      const response = await axios.get(`${API}/events/by-slug/${eventSlug}`);
      const eventData = response.data;
      setEventId(eventData.id);
      
      const storedAuth = sessionStorage.getItem(`event_auth_${eventData.id}`);
      if (storedAuth === "true") {
        setAuthenticated(true);
        fetchDataWithId(eventData.id);
        return;
      }
      
      if (!eventData.has_password) {
        sessionStorage.setItem(`event_auth_${eventData.id}`, "true");
        setAuthenticated(true);
        fetchDataWithId(eventData.id);
      } else {
        setNeedsPassword(true);
        setLoading(false);
      }
    } catch {
      toast.error("Event not found");
      navigate("/");
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!eventId) return;
    try {
      const response = await axios.post(`${API}/events/${eventId}/verify-password`, { password });
      if (response.data.valid) {
        sessionStorage.setItem(`event_auth_${eventId}`, "true");
        setAuthenticated(true);
        setNeedsPassword(false);
        setPasswordError("");
        fetchDataWithId(eventId);
      } else {
        setPasswordError("Incorrect password");
      }
    } catch (error) {
      setPasswordError("Error verifying password");
    }
  };

  const fetchDataWithId = async (id) => {
    setLoading(true);
    try {
      const [eventRes, guestsRes, statsRes] = await Promise.all([
        axios.get(`${API}/events/${id}`),
        axios.get(`${API}/events/${id}/guests`),
        axios.get(`${API}/events/${id}/stats`)
      ]);
      setEvent(eventRes.data);
      setGuests(guestsRes.data);
      setStats(statsRes.data);
    } catch (error) {
      toast.error("Error loading data");
      navigate("/");
    } finally {
      setLoading(false);
    }
  };

  const fetchGuests = async () => {
    if (!eventId) return;
    try {
      const [guestsRes, statsRes] = await Promise.all([
        axios.get(`${API}/events/${eventId}/guests`),
        axios.get(`${API}/events/${eventId}/stats`)
      ]);
      setGuests(guestsRes.data);
      setStats(statsRes.data);
    } catch (error) {
      toast.error("Error updating list");
    }
  };

  const handleAddGuest = () => {
    setEditingGuest(null);
    setGuestForm({ name: "", email: "", phone: "", notes: "", max_guests: 1 });
    setShowGuestModal(true);
  };

  const handleEditGuest = (guest) => {
    setEditingGuest(guest);
    setGuestForm({
      name: guest.name,
      email: guest.email,
      phone: guest.phone || "",
      notes: guest.notes,
      max_guests: guest.max_guests
    });
    setShowGuestModal(true);
  };

  const handleSaveGuest = async () => {
    if (!guestForm.name) {
      toast.error("Name is required");
      return;
    }

    setSavingGuest(true);
    try {
      if (editingGuest) {
        await axios.put(`${API}/events/${eventId}/guests/${editingGuest.id}`, guestForm);
        toast.success("Guest updated");
      } else {
        await axios.post(`${API}/events/${eventId}/guests`, guestForm);
        toast.success("Guest added");
      }
      setShowGuestModal(false);
      fetchGuests();
    } catch (error) {
      toast.error("Error saving guest");
    } finally {
      setSavingGuest(false);
    }
  };

  const handleDeleteGuest = async () => {
    if (!deleteGuestId) return;
    try {
      await axios.delete(`${API}/events/${eventId}/guests/${deleteGuestId}`);
      toast.success("Guest deleted");
      fetchGuests();
    } catch (error) {
      toast.error("Error deleting guest");
    } finally {
      setDeleteGuestId(null);
    }
  };

  const toggleSelectGuest = (guestId) => {
    setSelectedGuests(prev => {
      const next = new Set(prev);
      if (next.has(guestId)) next.delete(guestId);
      else next.add(guestId);
      return next;
    });
  };

  const toggleSelectAll = () => {
    const visibleIds = (sortOrder === "alpha"
      ? [...filteredGuests].sort((a, b) => a.name.localeCompare(b.name))
      : filteredGuests
    ).map(g => g.id);
    if (selectedGuests.size === visibleIds.length && visibleIds.every(id => selectedGuests.has(id))) {
      setSelectedGuests(new Set());
    } else {
      setSelectedGuests(new Set(visibleIds));
    }
  };

  const sendEmailToSelected = async () => {
    const selected = guests.filter(g => selectedGuests.has(g.id) && g.email);
    if (selected.length === 0) {
      toast.error("No selected guests with email");
      return;
    }
    setSendingSelected(true);
    let sent = 0, failed = 0;
    for (const guest of selected) {
      try {
        const invitationUrl = `${FRONTEND_URL}/api/i/${guest.unique_link}`;
        await axios.post(`${API}/events/${eventId}/send-invitation`, {
          guest_id: guest.id,
          invitation_url: invitationUrl
        });
        sent++;
      } catch {
        failed++;
      }
    }
    if (failed > 0) {
      toast.error(`${failed} email(s) failed`);
    }
    if (sent > 0) {
      toast.success(`Sent ${sent} invitation(s)`);
    }
    setSelectedGuests(new Set());
    fetchGuests();
    setSendingSelected(false);
    setConfirmBulkEmail(false);
  };

  const deleteSelectedGuests = async () => {
    setDeletingSelected(true);
    let deleted = 0;
    for (const guestId of selectedGuests) {
      try {
        await axios.delete(`${API}/events/${eventId}/guests/${guestId}`);
        deleted++;
      } catch {}
    }
    toast.success(`${deleted} guest(s) deleted`);
    setSelectedGuests(new Set());
    fetchGuests();
    setDeletingSelected(false);
    setConfirmBulkDelete(false);
  };

  const copyLink = async (uniqueLink) => {
    const link = `${FRONTEND_URL}/api/i/${uniqueLink}`;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied to clipboard");
    } catch (err) {
      const textArea = document.createElement("textarea");
      textArea.value = link;
      textArea.style.position = "fixed";
      textArea.style.left = "-999999px";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        document.execCommand('copy');
        toast.success("Link copied to clipboard");
      } catch (e) {
        toast.info(`Link: ${link}`);
      }
      document.body.removeChild(textArea);
    }
  };

  const sendInvitationEmail = async (guest) => {
    if (!guest.email) {
      toast.error("Guest has no email address");
      return;
    }
    
    setSendingEmail(guest.id);
    try {
      const invitationUrl = `${FRONTEND_URL}/api/i/${guest.unique_link}`;
      await axios.post(`${API}/events/${eventId}/send-invitation`, {
        guest_id: guest.id,
        invitation_url: invitationUrl
      });
      toast.success(`Invitation sent to ${guest.email}`);
      fetchGuests();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to send email");
      fetchGuests();
    } finally {
      setSendingEmail(null);
    }
  };

  const [confirmWhatsAppGuest, setConfirmWhatsAppGuest] = useState(null);

  const openWhatsApp = async (guest) => {
    const invitationUrl = `${FRONTEND_URL}/api/i/${guest.unique_link}`;
    const lang = event?.language || "en";
    const message = lang === "es"
      ? `Hola ${guest.name}! Estás invitado/a a ${event?.name || "nuestro evento"}. Por favor confirma tu asistencia aquí: ${invitationUrl}`
      : `Hi ${guest.name}! You're invited to ${event?.name || "our event"}. Please confirm your attendance here: ${invitationUrl}`;
    const phone = guest.phone.replace(/[^0-9+]/g, "");
    const waUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, "_blank");
    try {
      await axios.post(`${API}/events/${eventId}/guests/${guest.id}/mark-sent`);
      fetchGuests();
    } catch {}
    setConfirmWhatsAppGuest(null);
  };

  const sendAllInvitations = async () => {
    const guestsWithEmail = guests.filter(g => g.email);
    if (guestsWithEmail.length === 0) {
      toast.error("No guests with email addresses");
      return;
    }
    
    setSendingAll(true);
    try {
      const response = await axios.post(`${API}/events/${eventId}/send-all-invitations`, {
        invitation_base_url: FRONTEND_URL
      });
      if (response.data.failed > 0 && response.data.errors) {
        toast.error(
          `Failed (${response.data.failed}): ${response.data.errors.join(", ")}`,
          { duration: 10000 }
        );
        if (response.data.sent > 0) {
          toast.success(`Sent ${response.data.sent} invitations successfully`);
        }
      } else {
        toast.success(`Sent ${response.data.sent} invitations`);
      }
      fetchGuests();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to send invitations");
      fetchGuests();
    } finally {
      setSendingAll(false);
    }
  };

  const handleExportCSV = async () => {
    try {
      const response = await axios.get(`${API}/events/${eventId}/export-csv`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `guests_${eventId}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success("List exported successfully");
    } catch (error) {
      toast.error("Error exporting list");
    }
  };

  const handleImportCSV = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const csvContent = event.target.result;
        await axios.post(`${API}/events/${eventId}/import-csv`, { csv_content: csvContent });
        toast.success("Guests imported successfully");
        fetchGuests();
      } catch (error) {
        toast.error("Error importing CSV file");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const filteredGuests = guests.filter(guest => {
    const matchesFilter = filter === "all" 
      || (filter === "unsent" && (guest.rsvp_status === "unsent" || guest.rsvp_status === "error"))
      || guest.rsvp_status === filter;
    const matchesSearch = guest.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          guest.email.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const sortedGuests = sortOrder === "alpha"
    ? [...filteredGuests].sort((a, b) => a.name.localeCompare(b.name))
    : filteredGuests;

  const getStatusBadge = (status, sendError) => {
    switch (status) {
      case "confirmed":
        return <Badge className="bg-green-100 text-green-800 hover:bg-green-100"><CheckCircle className="w-3 h-3 mr-1" /> Confirmed</Badge>;
      case "declined":
        return <Badge className="bg-red-100 text-red-800 hover:bg-red-100"><XCircle className="w-3 h-3 mr-1" /> Declined</Badge>;
      case "pending":
        return <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100"><Clock className="w-3 h-3 mr-1" /> Pending</Badge>;
      case "error":
        return (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge className="bg-red-100 text-red-700 hover:bg-red-100 cursor-help"><AlertCircle className="w-3 h-3 mr-1" /> Error</Badge>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                <p className="text-sm">{sendError || "Send failed"}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        );
      case "unsent":
      default:
        return <Badge className="bg-stone-100 text-stone-600 hover:bg-stone-100"><Mail className="w-3 h-3 mr-1" /> Unsent</Badge>;
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  // Loading Screen
  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-stone-900"></div>
      </div>
    );
  }

  // Password Screen - only shown when event explicitly requires password
  if (needsPassword && !authenticated) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center p-6">
        <Card className="w-full max-w-md rounded-2xl shadow-lg">
          <CardHeader className="text-center">
            <CardTitle className="font-serif text-2xl">Event Access</CardTitle>
            <p className="text-stone-500 mt-2">Enter the password to view the admin panel</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  data-testid="event-password-check"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="rounded-xl"
                />
                {passwordError && (
                  <p className="text-sm text-red-500">{passwordError}</p>
                )}
              </div>
              <Button
                type="submit"
                data-testid="verify-password-btn"
                className="w-full bg-stone-900 text-white hover:bg-stone-800 rounded-full"
              >
                Access
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => navigate("/")}
                className="w-full rounded-full"
              >
                Back
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!authenticated) {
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
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
            
              <div>
                <h1 className="text-2xl md:text-3xl font-serif text-stone-900">{event?.name}</h1>
                <p className="text-stone-500 text-sm">
                  {formatDate(event?.date)} • {event?.time}
                </p>
              </div>
            </div>
            <Button
              data-testid="edit-event-btn"
              variant="outline"
              onClick={() => navigate(`/event/${eventSlug}/edit`)}
              className="rounded-full"
            >
              <Edit className="w-4 h-4 mr-2" />
              Edit Event
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <Card className="rounded-2xl border-stone-100 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center">
                  <Users className="w-6 h-6 text-stone-600" />
                </div>
                <div>
                  <p className="text-3xl font-serif font-bold text-stone-900">{stats?.total_invitations || 0}</p>
                  <p className="text-sm text-stone-500">Invitations</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-stone-100 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                  <UserCheck className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <p className="text-3xl font-serif font-bold text-stone-900">{stats?.confirmed || 0}</p>
                  <p className="text-sm text-stone-500">Confirmed</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-stone-100 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center">
                  <Clock className="w-6 h-6 text-amber-600" />
                </div>
                <div>
                  <p className="text-3xl font-serif font-bold text-stone-900">{stats?.pending || 0}</p>
                  <p className="text-sm text-stone-500">Pending</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-stone-100 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center">
                  <Users className="w-6 h-6 text-stone-500" />
                </div>
                <div>
                  <p className="text-3xl font-serif font-bold text-stone-900">{stats?.total_confirmed_guests || 0}</p>
                  <p className="text-sm text-stone-500">Total Guests</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Registry Section */}
        {event?.registry?.length > 0 && (
          <Card className="rounded-2xl border-stone-100 shadow-sm mb-8">
            <CardHeader>
              <CardTitle className="font-serif text-lg flex items-center gap-2">
                <Gift className="w-5 h-5" />
                Gift Registry
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-3">
                {event.registry.map((item, index) => (
                  <a
                    key={index}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 bg-stone-100 hover:bg-stone-200 rounded-full px-4 py-2 text-sm transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    {item.name}
                  </a>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Guest List */}
        <Card className="rounded-2xl border-stone-100 shadow-sm">
          <CardHeader>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <CardTitle className="font-serif text-xl">Guest List</CardTitle>
              <div className="flex flex-wrap gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImportCSV}
                  accept=".csv"
                  className="hidden"
                />
                <Button
                  variant="outline"
                  size="sm"
                  data-testid="send-all-btn"
                  onClick={() => setConfirmSendAll(true)}
                  disabled={sendingAll}
                  className="rounded-full text-blue-600 border-blue-200 hover:bg-blue-50"
                >
                  {sendingAll ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2" />
                  ) : (
                    <Send className="w-4 h-4 mr-2" />
                  )}
                  {sendingAll ? "Sending..." : "Send Email to All"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  data-testid="import-csv-btn"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-full"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Import CSV
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  data-testid="export-csv-btn"
                  onClick={handleExportCSV}
                  className="rounded-full"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Export CSV
                </Button>
                <Button
                  size="sm"
                  data-testid="add-guest-btn"
                  onClick={handleAddGuest}
                  className="bg-stone-900 text-white hover:bg-stone-800 rounded-full"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Guest
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {/* Filters */}
            <div className="flex flex-col md:flex-row gap-4 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                <Input
                  placeholder="Search guest..."
                  data-testid="search-guests"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 rounded-full border-stone-200"
                />
              </div>
              <div className="flex gap-2 overflow-x-auto">
                <button
                  data-testid="filter-all"
                  onClick={() => setFilter("all")}
                  className={`filter-tab whitespace-nowrap ${filter === "all" ? "active" : ""}`}
                >
                  All
                </button>
                <button
                  data-testid="filter-confirmed"
                  onClick={() => setFilter("confirmed")}
                  className={`filter-tab whitespace-nowrap ${filter === "confirmed" ? "active" : ""}`}
                >
                  Confirmed
                </button>
                <button
                  data-testid="filter-pending"
                  onClick={() => setFilter("pending")}
                  className={`filter-tab whitespace-nowrap ${filter === "pending" ? "active" : ""}`}
                >
                  Pending
                </button>
                <button
                  data-testid="filter-declined"
                  onClick={() => setFilter("declined")}
                  className={`filter-tab whitespace-nowrap ${filter === "declined" ? "active" : ""}`}
                >
                  Declined
                </button>
                <button
                  data-testid="filter-unsent"
                  onClick={() => setFilter("unsent")}
                  className={`filter-tab whitespace-nowrap ${filter === "unsent" ? "active" : ""}`}
                >
                  Unsent
                </button>
              </div>
            </div>

            {/* Selection Actions Bar */}
            {selectedGuests.size > 0 && (
              <div className="flex items-center gap-3 mb-4 p-3 bg-stone-50 rounded-xl border border-stone-200">
                <span className="text-sm text-stone-700 font-medium">{selectedGuests.size} selected</span>
                <div className="flex gap-2 ml-auto">
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid="bulk-send-email-btn"
                    onClick={() => setConfirmBulkEmail(true)}
                    disabled={sendingSelected}
                    className="rounded-full text-blue-600 border-blue-200 hover:bg-blue-50"
                  >
                    <Mail className="w-4 h-4 mr-1" />
                    {sendingSelected ? "Sending..." : "Send Email"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid="bulk-delete-btn"
                    onClick={() => setConfirmBulkDelete(true)}
                    disabled={deletingSelected}
                    className="rounded-full text-red-600 border-red-200 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4 mr-1" />
                    {deletingSelected ? "Deleting..." : "Delete"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedGuests(new Set())}
                    className="rounded-full text-stone-500"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {/* Table */}
            {filteredGuests.length === 0 ? (
              <div className="text-center py-12 text-stone-500">
                <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No guests to display</p>
                {filter !== "all" && (
                  <Button
                    variant="link"
                    onClick={() => setFilter("all")}
                    className="mt-2"
                  >
                    View all guests
                  </Button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full guest-table">
                  <thead>
                    <tr className="border-b border-stone-200">
                      <th className="w-10">
                        <Checkbox
                          data-testid="select-all-checkbox"
                          checked={sortedGuests.length > 0 && selectedGuests.size === sortedGuests.length && sortedGuests.every(g => selectedGuests.has(g.id))}
                          onCheckedChange={toggleSelectAll}
                        />
                      </th>
                      <th>
                        <button
                          data-testid="sort-name-btn"
                          onClick={() => setSortOrder(prev => prev === "recent" ? "alpha" : "recent")}
                          className="flex items-center gap-1 hover:text-stone-900 transition-colors"
                        >
                          Name
                          <span className="text-xs text-stone-400">{sortOrder === "alpha" ? "A-Z" : "↓"}</span>
                        </button>
                      </th>
                      <th>Email</th>
                      <th>Phone</th>
                      <th>Status</th>
                      <th>Guests</th>
                      <th>Link</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedGuests.map((guest) => (
                      <tr key={guest.id} data-testid={`guest-row-${guest.id}`}>
                        <td className="font-medium text-stone-900">
                          {guest.name}
                          {guest.notes && (
                            <p className="text-xs text-stone-500 mt-1">{guest.notes}</p>
                          )}
                          {guest.congratulations_response && (
                            <div className="mt-2 p-2 bg-amber-50 rounded-lg border border-amber-100">
                              <p className="text-xs text-amber-800 flex items-start gap-1">
                                <MessageCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                                <span className="italic">"{guest.congratulations_response}"</span>
                              </p>
                            </div>
                          )}
                          {guest.question_answers && Object.keys(guest.question_answers).length > 0 && (
                            <div className="mt-2 space-y-1">
                              {event?.custom_questions?.map((q) => {
                                const answer = guest.question_answers[q.id];
                                if (!answer) return null;
                                return (
                                  <div key={q.id} className="p-2 bg-blue-50 rounded-lg border border-blue-100">
                                    <p className="text-xs text-blue-600 font-medium">{q.question}</p>
                                    <p className="text-xs text-blue-800">{answer}</p>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </td>
                        <td className="text-stone-600">{guest.email || "-"}</td>
                        <td className="text-stone-600">{guest.phone || "-"}</td>
                        <td>{getStatusBadge(guest.rsvp_status, guest.send_error)}</td>
                        <td className="text-stone-600">
                          {guest.rsvp_status === "confirmed" 
                            ? `${guest.confirmed_guests} / ${guest.max_guests}`
                            : `- / ${guest.max_guests}`
                          }
                        </td>
                        <td>
                          <div className="flex items-center gap-1">
                            <button
                              data-testid={`copy-link-${guest.id}`}
                              onClick={() => copyLink(guest.unique_link)}
                              className="link-copy text-xs"
                            >
                              <Copy className="w-3 h-3" />
                              Copy
                            </button>
                            {guest.email && (
                              <Button
                                variant="ghost"
                                size="sm"
                                data-testid={`send-email-${guest.id}`}
                                onClick={() => setConfirmEmailGuest(guest)}
                                disabled={sendingEmail === guest.id}
                                className="h-8 px-2 rounded-full text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                              >
                                {sendingEmail === guest.id ? (
                                  <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-blue-600" />
                                ) : (
                                  <Mail className="w-4 h-4" />
                                )}
                              </Button>
                            )}
                            {guest.phone && (
                              <Button
                                variant="ghost"
                                size="sm"
                                data-testid={`send-whatsapp-${guest.id}`}
                                onClick={() => setConfirmWhatsAppGuest(guest)}
                                className="h-8 px-2 rounded-full text-green-600 hover:text-green-700 hover:bg-green-50"
                              >
                                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                                </svg>
                              </Button>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              data-testid={`edit-guest-${guest.id}`}
                              onClick={() => handleEditGuest(guest)}
                              className="h-8 w-8 p-0 rounded-full"
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              data-testid={`delete-guest-${guest.id}`}
                              onClick={() => setDeleteGuestId(guest.id)}
                              className="h-8 w-8 p-0 rounded-full text-red-500 hover:text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      {/* Add/Edit Guest Modal */}
      <Dialog open={showGuestModal} onOpenChange={setShowGuestModal}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {editingGuest ? "Edit Guest" : "Add Guest"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="guest-name">Name *</Label>
              <Input
                id="guest-name"
                data-testid="guest-name-input"
                value={guestForm.name}
                onChange={(e) => setGuestForm({ ...guestForm, name: e.target.value })}
                placeholder="Full name"
                className="rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="guest-email">Email</Label>
              <Input
                id="guest-email"
                type="email"
                data-testid="guest-email-input"
                value={guestForm.email}
                onChange={(e) => setGuestForm({ ...guestForm, email: e.target.value })}
                placeholder="email@example.com"
                className="rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="guest-phone">Phone (with country code)</Label>
              <Input
                id="guest-phone"
                type="tel"
                data-testid="guest-phone-input"
                value={guestForm.phone}
                onChange={(e) => setGuestForm({ ...guestForm, phone: e.target.value })}
                placeholder="+61 412 345 678"
                className="rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="guest-max">Maximum Guests Allowed</Label>
              <Input
                id="guest-max"
                type="number"
                min="1"
                max="20"
                data-testid="guest-max-input"
                value={guestForm.max_guests}
                onChange={(e) => setGuestForm({ ...guestForm, max_guests: parseInt(e.target.value) || 1 })}
                className="rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="guest-notes">Notes</Label>
              <Textarea
                id="guest-notes"
                data-testid="guest-notes-input"
                value={guestForm.notes}
                onChange={(e) => setGuestForm({ ...guestForm, notes: e.target.value })}
                placeholder="Additional notes..."
                className="rounded-xl"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              data-testid="cancel-guest-btn"
              onClick={() => setShowGuestModal(false)}
              className="rounded-full"
            >
              Cancel
            </Button>
            <Button
              data-testid="save-guest-btn"
              onClick={handleSaveGuest}
              disabled={savingGuest}
              className="bg-stone-900 text-white hover:bg-stone-800 rounded-full"
            >
              {savingGuest ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Guest Confirmation */}
      <AlertDialog open={!!deleteGuestId} onOpenChange={() => setDeleteGuestId(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif text-xl">
              Delete this guest?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">Cancel</AlertDialogCancel>
            <AlertDialogAction
              data-testid="confirm-delete-guest-btn"
              onClick={handleDeleteGuest}
              className="bg-red-600 hover:bg-red-700 rounded-full"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Send Email to Single Guest Confirmation */}
      <AlertDialog open={!!confirmEmailGuest} onOpenChange={() => setConfirmEmailGuest(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif text-xl">
              Send email to {confirmEmailGuest?.name}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              An invitation email will be sent to {confirmEmailGuest?.email}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">Cancel</AlertDialogCancel>
            <AlertDialogAction
              data-testid="confirm-send-email-btn"
              onClick={() => {
                sendInvitationEmail(confirmEmailGuest);
                setConfirmEmailGuest(null);
              }}
              className="bg-stone-900 hover:bg-stone-800 rounded-full"
            >
              Send
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Send All Emails Confirmation */}
      <AlertDialog open={confirmSendAll} onOpenChange={() => setConfirmSendAll(false)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif text-xl">
              Send email to all guests?
            </AlertDialogTitle>
            <AlertDialogDescription>
              An invitation email will be sent to all guests with an email address ({guests.filter(g => g.email).length} guests).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">Cancel</AlertDialogCancel>
            <AlertDialogAction
              data-testid="confirm-send-all-btn"
              onClick={() => {
                sendAllInvitations();
                setConfirmSendAll(false);
              }}
              className="bg-stone-900 hover:bg-stone-800 rounded-full"
            >
              Send
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Send WhatsApp Confirmation */}
      <AlertDialog open={!!confirmWhatsAppGuest} onOpenChange={() => setConfirmWhatsAppGuest(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif text-xl">
              Send WhatsApp to {confirmWhatsAppGuest?.name}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Open WhatsApp to send the invitation to {confirmWhatsAppGuest?.name}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">Cancel</AlertDialogCancel>
            <AlertDialogAction
              data-testid="confirm-send-whatsapp-btn"
              onClick={() => openWhatsApp(confirmWhatsAppGuest)}
              className="bg-green-600 hover:bg-green-700 rounded-full"
            >
              Open WhatsApp & Send
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
