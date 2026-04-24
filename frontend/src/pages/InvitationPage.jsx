import { useState, useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { Calendar, Clock, MapPin, Gift, ExternalLink, Users, Check, X, Heart, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const TRANSLATIONS = {
  en: {
    viewInvitation: "View Invitation",
    viewWithoutMusic: "View without music",
    youAreInvitedTo: "You are invited to",
    dear: "Dear",
    weInviteYou: "We invite you to celebrate with us",
    date: "Date",
    time: "Time",
    location: "Location",
    yourResponse: "Your Response",
    confirmAttendance: "Confirm Your Attendance",
    changeResponse: "You can change your response if needed",
    yesAttend: "Yes, I'll attend",
    cantMakeIt: "Can't make it",
    howManyGuests: "How many guests will attend?",
    guest: "guest",
    guests: "guests",
    maxAllowed: "Maximum allowed",
    messageToHost: "Message to the host(s) (optional)",
    congratsMessage: "Congratulations message (optional)",
    writeCongrats: "Write a congratulations message...",
    writeMessage: "Write a message to the host(s)...",
    yourAnswer: "Your answer...",
    submitting: "Submitting...",
    updateResponse: "Update Response",
    confirm: "Confirm",
    giftRegistry: "Gift Registry",
    withLove: "With love",
    linkInvalid: "The invitation link is invalid or has expired.",
    selectAttendance: "Please select if you will attend or not",
    attendanceConfirmed: "Attendance confirmed!",
    responseRecorded: "Response recorded",
    errorSubmitting: "Error submitting response",
  },
  es: {
    viewInvitation: "Ver Invitación",
    viewWithoutMusic: "Ver sin música",
    youAreInvitedTo: "Estás invitado/a a",
    dear: "Querido/a",
    weInviteYou: "Te invitamos a celebrar con nosotros",
    date: "Fecha",
    time: "Hora",
    location: "Ubicación",
    yourResponse: "Tu Respuesta",
    confirmAttendance: "Confirma tu Asistencia",
    changeResponse: "Puedes cambiar tu respuesta si lo necesitas",
    yesAttend: "Sí, asistiré",
    cantMakeIt: "No puedo asistir",
    howManyGuests: "¿Cuántos invitados asistirán?",
    guest: "invitado",
    guests: "invitados",
    maxAllowed: "Máximo permitido",
    messageToHost: "Mensaje para los anfitriones (opcional)",
    congratsMessage: "Mensaje de felicitación (opcional)",
    writeCongrats: "Escribe un mensaje de felicitación...",
    writeMessage: "Escribe un mensaje para los anfitriones...",
    yourAnswer: "Tu respuesta...",
    submitting: "Enviando...",
    updateResponse: "Actualizar Respuesta",
    confirm: "Confirmar",
    giftRegistry: "Mesa de Regalos",
    withLove: "Con cariño",
    linkInvalid: "El link de la invitación no es válido o ha expirado.",
    selectAttendance: "Por favor selecciona si asistirás o no",
    attendanceConfirmed: "¡Asistencia confirmada!",
    responseRecorded: "Respuesta registrada",
    errorSubmitting: "Error al enviar la respuesta",
  }
};

export default function InvitationPage() {
  const { uniqueLink } = useParams();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [invitation, setInvitation] = useState(null);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [showMusicPrompt, setShowMusicPrompt] = useState(false);
  const audioRef = useRef(null);

  const [rsvpForm, setRsvpForm] = useState({
    attending: null,
    num_guests: 1,
    message: "",
    question_answers: {}
  });

  useEffect(() => {
    fetchInvitation();
  }, [uniqueLink]);

  useEffect(() => {
    if (invitation?.event?.background_music) {
      setShowMusicPrompt(true);
    }
  }, [invitation]);

  const toggleMusic = () => {
    if (audioRef.current) {
      if (isMusicPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play().catch(() => {});
      }
      setIsMusicPlaying(!isMusicPlaying);
    }
  };

  const startWithMusic = () => {
    setShowMusicPrompt(false);
    if (audioRef.current) {
      audioRef.current.play().catch(() => {});
      setIsMusicPlaying(true);
    }
  };

  const startWithoutMusic = () => {
    setShowMusicPrompt(false);
  };

  const fetchInvitation = async () => {
    try {
      const response = await axios.get(`${API}/invitation/${uniqueLink}`);
      setInvitation(response.data);
      
      if (response.data.guest.rsvp_status === "confirmed" || response.data.guest.rsvp_status === "declined") {
        setRsvpForm({
          attending: response.data.guest.rsvp_status === "confirmed",
          num_guests: response.data.guest.confirmed_guests || 1,
          message: response.data.guest.congratulations_response || "",
          question_answers: response.data.guest.question_answers || {}
        });
      }
    } catch (err) {
      setError("Invitation not found");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitRSVP = async () => {
    if (rsvpForm.attending === null) {
      toast.error(t.selectAttendance);
      return;
    }

    setSubmitting(true);
    try {
      const response = await axios.post(`${API}/invitation/${uniqueLink}/rsvp`, {
        attending: rsvpForm.attending,
        num_guests: rsvpForm.attending ? rsvpForm.num_guests : 0,
        message: rsvpForm.message,
        question_answers: rsvpForm.question_answers
      });
      
      setSuccessMessage(response.data.message);
      await fetchInvitation();
      toast.success(rsvpForm.attending ? t.attendanceConfirmed : t.responseRecorded);
    } catch (err) {
      toast.error(err.response?.data?.detail || t.errorSubmitting);
    } finally {
      setSubmitting(false);
    }
  };

  const lang = (invitation?.event?.language) || "en";
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    const formatted = date.toLocaleDateString(lang === "es" ? "es-ES" : "en-US", { 
      weekday: 'long',
      day: 'numeric', 
      month: 'long', 
      year: 'numeric' 
    });
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-stone-900"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center p-6">
        <Card className="max-w-md w-full rounded-2xl text-center p-8">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <X className="w-8 h-8 text-red-600" />
          </div>
          <h1 className="text-2xl font-serif text-stone-900 mb-2">{error}</h1>
        </Card>
      </div>
    );
  }

  const { guest, event } = invitation;
  const hasResponded = guest.rsvp_status === "confirmed" || guest.rsvp_status === "declined";

  // Music prompt overlay
  if (showMusicPrompt && event.background_music) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center p-6">
        <audio ref={audioRef} src={event.background_music} loop />
        <Card className="max-w-md w-full rounded-2xl text-center animate-scale-in overflow-hidden">
          <CardContent className="p-8">
            <h2 className="text-3xl font-serif text-stone-900 mb-8">
              {event.name}
            </h2>
            <div className="flex flex-col gap-3">
              <Button
                data-testid="start-with-music-btn"
                onClick={startWithMusic}
                className="w-full bg-stone-900 text-white hover:bg-stone-800 rounded-full py-4"
              >
                <Volume2 className="w-4 h-4 mr-2" />
                {t.viewInvitation}
              </Button>
              <Button
                data-testid="start-without-music-btn"
                variant="ghost"
                onClick={startWithoutMusic}
                className="w-full rounded-full py-4 text-stone-500"
              >
                <VolumeX className="w-4 h-4 mr-2" />
                {t.viewWithoutMusic}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF9]">
      {/* Background Music Audio Element */}
      {event.background_music && (
        <audio ref={audioRef} src={event.background_music} loop />
      )}

      {/* Music Control Button - Fixed Position */}
      {event.background_music && (
        <button
          data-testid="music-toggle-btn"
          onClick={toggleMusic}
          className="fixed bottom-6 right-6 z-50 w-12 h-12 bg-white rounded-full shadow-lg flex items-center justify-center hover:bg-stone-50 transition-colors border border-stone-200"
        >
          {isMusicPlaying ? (
            <Volume2 className="w-5 h-5 text-stone-700" />
          ) : (
            <VolumeX className="w-5 h-5 text-stone-400" />
          )}
        </button>
      )}

      {/* Hero Section with Invitation Image */}
      <div className="relative">
        {event.invitation_image ? (
          <div className="w-full">
            <img
              src={event.invitation_image}
              alt="Invitation"
              className="w-full h-auto max-h-[70vh] object-contain bg-stone-100"
            />
          </div>
        ) : (
          <div className="w-full bg-gradient-to-b from-stone-100 to-stone-50 py-16 md:py-24">
            <div className="text-center px-6">
              <p className="font-serif italic text-stone-400 text-lg mb-4 animate-fade-in">
                {t.youAreInvitedTo}
              </p>
              <h1 className="text-4xl md:text-6xl lg:text-7xl font-serif text-stone-800 mb-4 animate-slide-up">
                {event.name}
              </h1>
              {event.couple_names && (
                <p className="text-xl md:text-2xl font-serif italic text-stone-600 animate-fade-in stagger-2">
                  {event.couple_names}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Content Section */}
      <div className="max-w-2xl mx-auto px-6 py-12 space-y-8">
        {/* Welcome Message */}
        <div className="text-center animate-fade-in">
          <p className="text-stone-500 font-serif italic text-lg mb-2">{t.dear}</p>
          <h2 className="text-3xl md:text-4xl font-serif text-stone-900 mb-2">
            {guest.name}
          </h2>
          <p className="text-stone-500">{t.weInviteYou}</p>
        </div>

        {/* Event Details Card */}
        <Card className="rounded-2xl border-stone-100 shadow-sm animate-slide-up">
          <CardContent className="p-6 md:p-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="flex items-center gap-4 md:flex-col md:text-center">
                <div className="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center flex-shrink-0">
                  <Calendar className="w-5 h-5 text-stone-600" />
                </div>
                <div>
                  <p className="text-xs text-stone-500 uppercase tracking-wider mb-1">{t.date}</p>
                  <p className="text-stone-900">{formatDate(event.date)}</p>
                </div>
              </div>

              <div className="flex items-center gap-4 md:flex-col md:text-center">
                <div className="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center flex-shrink-0">
                  <Clock className="w-5 h-5 text-stone-600" />
                </div>
                <div>
                  <p className="text-xs text-stone-500 uppercase tracking-wider mb-1">{t.time}</p>
                  <p className="text-stone-900">{event.time}</p>
                </div>
              </div>

              {event.location?.title && (
                <div className="flex items-center gap-4 md:flex-col md:text-center">
                  <div className="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center flex-shrink-0">
                    <MapPin className="w-5 h-5 text-stone-600" />
                  </div>
                  <div>
                    <p className="text-xs text-stone-500 uppercase tracking-wider mb-1">{t.location}</p>
                    <p className="text-stone-900">{event.location.title}</p>
                    {event.location.subtitle && (
                      <p className="text-stone-500 text-sm">{event.location.subtitle}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Success Message - Shows inline after confirmation */}
        {successMessage && (
          <div className="bg-green-50 border border-green-200 rounded-2xl p-6 text-center animate-scale-in">
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Heart className="w-6 h-6 text-green-600" />
            </div>
            <p className="text-green-800 text-lg">{successMessage}</p>
          </div>
        )}

        {/* RSVP Form Card */}
        <Card className="rounded-2xl border-stone-100 shadow-sm animate-slide-up stagger-2">
          <CardContent className="p-6 md:p-8 space-y-6">
            <div className="text-center">
              <h3 className="text-2xl font-serif text-stone-900 mb-1">
                {hasResponded ? t.yourResponse : t.confirmAttendance}
              </h3>
              {hasResponded && (
                <p className="text-sm text-stone-500">{t.changeResponse}</p>
              )}
            </div>

            {/* Attendance Selection */}
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                data-testid="rsvp-yes-btn"
                onClick={() => setRsvpForm({ ...rsvpForm, attending: true })}
                className={`p-6 rounded-2xl border-2 transition-all duration-300 ${
                  rsvpForm.attending === true
                    ? "border-green-500 bg-green-50 text-green-800 shadow-md"
                    : "border-stone-200 hover:border-stone-300 text-stone-600 hover:bg-stone-50"
                }`}
              >
                <Check className={`w-8 h-8 mx-auto mb-3 ${rsvpForm.attending === true ? "text-green-600" : ""}`} />
                <p className="font-serif text-lg">{t.yesAttend}</p>
              </button>
              <button
                type="button"
                data-testid="rsvp-no-btn"
                onClick={() => setRsvpForm({ ...rsvpForm, attending: false })}
                className={`p-6 rounded-2xl border-2 transition-all duration-300 ${
                  rsvpForm.attending === false
                    ? "border-red-400 bg-red-50 text-red-800 shadow-md"
                    : "border-stone-200 hover:border-stone-300 text-stone-600 hover:bg-stone-50"
                }`}
              >
                <X className={`w-8 h-8 mx-auto mb-3 ${rsvpForm.attending === false ? "text-red-500" : ""}`} />
                <p className="font-serif text-lg">{t.cantMakeIt}</p>
              </button>
            </div>

            {/* Number of Guests */}
            {rsvpForm.attending === true && (
              <div className="space-y-3 animate-slide-up">
                <Label className="flex items-center gap-2 text-stone-700">
                  <Users className="w-4 h-4" />
                  {t.howManyGuests}
                </Label>
                <Select
                  value={rsvpForm.num_guests.toString()}
                  onValueChange={(value) => setRsvpForm({ ...rsvpForm, num_guests: parseInt(value) })}
                >
                  <SelectTrigger data-testid="num-guests-select" className="rounded-xl h-12">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: guest.max_guests }, (_, i) => i + 1).map((num) => (
                      <SelectItem key={num} value={num.toString()}>
                        {num} {num === 1 ? t.guest : t.guests}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-stone-500">
                  {t.maxAllowed}: {guest.max_guests} {guest.max_guests === 1 ? t.guest : t.guests}
                </p>
              </div>
            )}

            {/* Custom Questions */}
            {rsvpForm.attending === true && event.custom_questions?.length > 0 && (
              <div className="space-y-4 animate-slide-up">
                {event.custom_questions.map((q, index) => (
                  <div key={q.id} className="space-y-2">
                    <Label className="text-stone-700">
                      {q.question} {q.required && <span className="text-red-500">*</span>}
                    </Label>
                    <Textarea
                      data-testid={`custom-question-${index}`}
                      value={rsvpForm.question_answers[q.id] || ""}
                      onChange={(e) => setRsvpForm({ 
                        ...rsvpForm, 
                        question_answers: { 
                          ...rsvpForm.question_answers, 
                          [q.id]: e.target.value 
                        } 
                      })}
                      placeholder={t.yourAnswer}
                      className="rounded-xl min-h-[80px] resize-none"
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Message */}
            {rsvpForm.attending !== null && (
              <div className="space-y-3 animate-slide-up">
                <Label className="text-stone-700">
                  {rsvpForm.attending 
                    ? t.messageToHost
                    : t.congratsMessage}
                </Label>
                <Textarea
                  data-testid="rsvp-message"
                  value={rsvpForm.message}
                  onChange={(e) => setRsvpForm({ ...rsvpForm, message: e.target.value })}
                  placeholder={rsvpForm.attending 
                    ? t.writeCongrats
                    : t.writeMessage}
                  className="rounded-xl min-h-[120px] resize-none"
                />
              </div>
            )}

            {/* Submit Button */}
            <Button
              data-testid="submit-rsvp-btn"
              onClick={handleSubmitRSVP}
              disabled={submitting || rsvpForm.attending === null}
              className="w-full bg-stone-900 text-white hover:bg-stone-800 rounded-full py-6 text-lg shadow-lg hover:shadow-xl transition-all duration-300 disabled:opacity-50"
            >
              {submitting ? t.submitting : hasResponded ? t.updateResponse : t.confirm}
            </Button>
          </CardContent>
        </Card>

        {/* Registry Section */}
        {event.registry?.length > 0 && (
          <Card className="rounded-2xl border-stone-100 shadow-sm animate-slide-up stagger-3">
            <CardContent className="p-6 md:p-8">
              <div className="flex items-center justify-center gap-2 mb-6">
                <Gift className="w-5 h-5 text-stone-600" />
                <h3 className="font-serif text-xl text-stone-900">{t.giftRegistry}</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {event.registry.map((item, index) => (
                  <a
                    key={index}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-4 bg-stone-50 rounded-xl hover:bg-stone-100 transition-colors group"
                  >
                    <div>
                      <p className="text-stone-900 group-hover:text-stone-700">{item.name}</p>
                      {item.description && (
                        <p className="text-sm text-stone-500">{item.description}</p>
                      )}
                    </div>
                    <ExternalLink className="w-4 h-4 text-stone-400 group-hover:text-stone-600" />
                  </a>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Footer */}
        <div className="text-center py-8">
          <p className="font-serif italic text-stone-400">
            {t.withLove}, {event.couple_names || ""}
          </p>
        </div>
      </div>
    </div>
  );
}
