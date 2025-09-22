"use client"

import { MessageSquare, User, Clock, Eye, ArrowRight } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"

interface Conversation {
  sessionId: string
  messageCount: number
  lastMessage: {
    userMessage: string
    botResponse: string
    source: 'kb' | 'llm' | 'mixed'
  }
  lastMessageAt: string
  firstMessageAt: string
}

interface RecentActivityProps {
  conversations: Conversation[]
  onViewConversation: (sessionId: string) => void
}

export function RecentActivity({ conversations, onViewConversation }: RecentActivityProps) {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60)
    
    if (diffInHours < 1) {
      return `${Math.round(diffInHours * 60)} min ago`
    } else if (diffInHours < 24) {
      return `${Math.round(diffInHours)} hours ago`
    } else {
      return date.toLocaleDateString()
    }
  }

  const getSourceBadge = (source: 'kb' | 'llm' | 'mixed') => {
    const badges = {
      kb: { label: 'KB', color: 'bg-green-500/10 text-green-600 border-green-500/20' },
      llm: { label: 'AI', color: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
      mixed: { label: 'Mixed', color: 'bg-purple-500/10 text-purple-600 border-purple-500/20' },
    }
    
    const badge = badges[source]
    return (
      <Badge variant="outline" className={badge.color}>
        {badge.label}
      </Badge>
    )
  }

  if (conversations.length === 0) {
    return (
      <Card className="gradient-card border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <MessageSquare className="h-5 w-5" />
            <span>Recent Activity</span>
          </CardTitle>
          <CardDescription>
            Recent conversations with your chatbots
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center py-8">
          <div className="w-16 h-16 bg-muted/50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <MessageSquare className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="font-semibold mb-2">No conversations yet</h3>
          <p className="text-sm text-muted-foreground">
            Conversations will appear here once visitors start chatting with your bots.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="gradient-card border-border/50">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center space-x-2">
              <MessageSquare className="h-5 w-5" />
              <span>Recent Activity</span>
            </CardTitle>
            <CardDescription>
              Latest {conversations.length} conversations
            </CardDescription>
          </div>
          <Button variant="ghost" size="sm">
            View All
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {conversations.map((conversation) => (
          <div 
            key={conversation.sessionId}
            className="group p-4 rounded-lg border border-border/50 hover:bg-accent/50 transition-colors cursor-pointer"
            onClick={() => onViewConversation(conversation.sessionId)}
          >
            <div className="flex items-start space-x-3">
              <Avatar className="h-10 w-10 bg-primary/10">
                <AvatarFallback className="text-primary">
                  <User className="h-5 w-5" />
                </AvatarFallback>
              </Avatar>
              
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="text-sm font-medium">
                      Session {conversation.sessionId.slice(-8)}
                    </span>
                    {getSourceBadge(conversation.lastMessage.source)}
                    <Badge variant="secondary" className="text-xs">
                      {conversation.messageCount} messages
                    </Badge>
                  </div>
                  <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    <span>{formatDate(conversation.lastMessageAt)}</span>
                  </div>
                </div>
                
                <div className="space-y-1">
                  <div className="text-sm">
                    <span className="font-medium text-muted-foreground">User:</span>
                    <span className="ml-2 text-foreground">
                      {conversation.lastMessage.userMessage.length > 80
                        ? `${conversation.lastMessage.userMessage.slice(0, 80)}...`
                        : conversation.lastMessage.userMessage}
                    </span>
                  </div>
                  <div className="text-sm">
                    <span className="font-medium text-muted-foreground">Bot:</span>
                    <span className="ml-2 text-foreground">
                      {conversation.lastMessage.botResponse.length > 80
                        ? `${conversation.lastMessage.botResponse.slice(0, 80)}...`
                        : conversation.lastMessage.botResponse}
                    </span>
                  </div>
                </div>
                
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    Duration: {Math.round(
                      (new Date(conversation.lastMessageAt).getTime() - 
                       new Date(conversation.firstMessageAt).getTime()) / 60000
                    )} min
                  </span>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="opacity-0 group-hover:opacity-100 transition-opacity h-6 px-2"
                  >
                    <Eye className="h-3 w-3 mr-1" />
                    View
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}