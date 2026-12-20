import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Bot, Loader2, Plus, RefreshCw, Send, Trash2, User as UserIcon } from "lucide-react";
import { chatbotApi, tripsApi } from "../api/services";
import { extractApiError } from "../api/client";
import { useToast } from "../context/ToastContext";
import { Button } from "../components/common/Button";
import { Badge } from "../components/common/UiAtoms";
import { Skeleton } from "../components/common/Skeleton";

export function AssistantPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedTripId, setSelectedTripId] = useState<string>("");
  const [input, setInput] = useState("");
  const [lastError, setLastError] = useState<string | null>(null);

  const { data: statusData } = useQuery({
    queryKey: ["chatbot-status"],
    queryFn: chatbotApi.status,
  });

  const { data: convData, isLoading } = useQuery({
    queryKey: ["chat-conversations"],
    queryFn: chatbotApi.conversations,
  });

  const { data: tripsData } = useQuery({
    queryKey: ["trips-chat-select"],
    queryFn: () => tripsApi.list({ page_size: 20 }),
  });

  const conversations = convData?.results || [];
  const activeConv = conversations.find((c) => c.id === selectedId) || conversations[0] || null;

  const createConvMut = useMutation({
    mutationFn: () =>
      chatbotApi.createConversation({
        trip: selectedTripId ? Number(selectedTripId) : null,
      }),
    onSuccess: (conv) => {
      queryClient.invalidateQueries({ queryKey: ["chat-conversations"] });
      setSelectedId(conv.id);
      setLastError(null);
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  const deleteConvMut = useMutation({
    mutationFn: (id: number) => chatbotApi.deleteConversation(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat-conversations"] });
      setSelectedId(null);
      setLastError(null);
      showToast("Conversation deleted.", "info");
    },
  });

  const sendMut = useMutation({
    mutationFn: async ({ convId, text }: { convId: number; text: string }) =>
      chatbotApi.sendMessage(convId, text),
    onSuccess: () => {
      setInput("");
      setLastError(null);
      queryClient.invalidateQueries({ queryKey: ["chat-conversations"] });
    },
    onError: (err) => {
      queryClient.invalidateQueries({ queryKey: ["chat-conversations"] });
      setLastError(extractApiError(err, "Unable to reach AI assistant."));
    },
  });

  const retryMut = useMutation({
    mutationFn: (convId: number) => chatbotApi.retryLast(convId),
    onSuccess: () => {
      setLastError(null);
      queryClient.invalidateQueries({ queryKey: ["chat-conversations"] });
    },
    onError: (err) => {
      setLastError(extractApiError(err));
    },
  });

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    let convId = activeConv?.id;
    if (!convId) {
      const created = await createConvMut.mutateAsync();
      convId = created.id;
    }
    sendMut.mutate({ convId, text });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-tealaccent-600 dark:text-amberaccent-400">
            Conversational Planner
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-forest-800 dark:text-white mt-0.5">
            AI Travel Assistant
          </h1>
          <p className="text-sm text-mutedslate dark:text-slate-300">
            Ask about destinations, itinerary customizations, or budget breakdowns grounded in your saved trip.
          </p>
        </div>
        {statusData && (
          <Badge variant={statusData.configured ? "teal" : "amber"}>
            {statusData.configured ? "Live LLM Connected" : "LLM API Key Not Configured"}
          </Badge>
        )}
      </div>

      {statusData && !statusData.configured && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{statusData.message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Conversations Sidebar */}
        <div className="card-surface p-4 space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-500">Attach Trip Context (Optional)</label>
            <select
              value={selectedTripId}
              onChange={(e) => setSelectedTripId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs"
            >
              <option value="">General Travel Chat</option>
              {tripsData?.results.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.destination_detail.name})
                </option>
              ))}
            </select>
            <Button size="sm" className="w-full" onClick={() => createConvMut.mutate()} loading={createConvMut.isPending}>
              <Plus className="w-4 h-4" /> New Conversation
            </Button>
          </div>

          <div className="space-y-1.5 max-h-96 overflow-y-auto">
            {isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : conversations.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No saved conversations yet.</p>
            ) : (
              conversations.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs cursor-pointer ${
                    activeConv?.id === c.id
                      ? "bg-tealaccent-50 dark:bg-tealaccent-700/20 text-tealaccent-700 dark:text-tealaccent-100 font-semibold"
                      : "hover:bg-slate-50 dark:hover:bg-navy-700/40"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => { setSelectedId(c.id); setLastError(null); }}
                    className="flex-1 text-left truncate"
                  >
                    {c.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteConvMut.mutate(c.id)}
                    className="text-slate-400 hover:text-rose-600"
                    aria-label="Delete conversation"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Chat Area */}
        <div className="lg:col-span-3 card-surface flex flex-col h-[580px] overflow-hidden">
          <div className="px-5 py-3.5 bg-sand-50/70 dark:bg-navy-900/60 border-b border-sand-200/80 dark:border-navy-700 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-sm text-navy-900 dark:text-white">
                {activeConv ? activeConv.title : "Start a new travel conversation"}
              </h2>
              {activeConv?.trip_title && (
                <span className="text-xs text-tealaccent-600">Context: {activeConv.trip_title}</span>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {!activeConv || activeConv.messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-2 text-slate-500">
                <Bot className="w-10 h-10 text-tealaccent-600" />
                <p className="text-sm font-medium text-navy-800 dark:text-slate-200">
                  Ask anything about destinations, budgets, or itinerary adjustments
                </p>
                <p className="text-xs">
                  Suggestions distinguish general planning advice from verified live external data.
                </p>
              </div>
            ) : (
              activeConv.messages.map((m) => (
                <div key={m.id} className={`flex gap-3 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  {m.role === "assistant" && (
                    <span className="w-8 h-8 rounded-full bg-tealaccent-600 text-white flex items-center justify-center shrink-0">
                      <Bot className="w-4 h-4" />
                    </span>
                  )}
                  <div
                    className={`max-w-[78%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                      m.role === "user"
                        ? "bg-navy-800 text-white"
                        : "bg-sand-50 dark:bg-navy-900 text-navy-900 dark:text-slate-100 border border-slate-200 dark:border-navy-700"
                    }`}
                  >
                    {m.content}
                  </div>
                  {m.role === "user" && (
                    <span className="w-8 h-8 rounded-full bg-slate-200 dark:bg-navy-700 flex items-center justify-center shrink-0">
                      <UserIcon className="w-4 h-4" />
                    </span>
                  )}
                </div>
              ))
            )}

            {(sendMut.isPending || retryMut.isPending) && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-tealaccent-600" />
                <span>Assistant is preparing a response...</span>
              </div>
            )}

            {lastError && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 p-3 flex items-center justify-between gap-3 text-xs text-rose-800 dark:text-rose-200">
                <span>{lastError}</span>
                {activeConv && (
                  <Button size="sm" variant="outline" onClick={() => retryMut.mutate(activeConv.id)}>
                    <RefreshCw className="w-3.5 h-3.5" /> Retry
                  </Button>
                )}
              </div>
            )}
          </div>

          <form onSubmit={handleSend} className="p-4 border-t border-slate-100 dark:border-navy-700 flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask for itinerary ideas, food spots, or budget explanation..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
            <Button type="submit" loading={sendMut.isPending}>
              <Send className="w-4 h-4" /> Send
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
