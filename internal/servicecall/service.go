// Package servicecall implements the waiter-call slice of the venue runtime.
package servicecall

import (
	"context"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
	"google.golang.org/protobuf/encoding/protojson"
	"google.golang.org/protobuf/types/known/timestamppb"

	restaurantv1 "github.com/Rouclec/restaurant-service/gen/restaurant/v1"
	"github.com/Rouclec/restaurant-service/internal/dbstore"
	"github.com/Rouclec/restaurant-service/internal/sse"
)

// Service implements restaurantv1.ServiceCallServiceServer over Postgres,
// publishing live updates through the SSE broker.
type Service struct {
	restaurantv1.UnimplementedServiceCallServiceServer
	q      *dbstore.Queries
	broker *sse.Broker
}

func New(q *dbstore.Queries, broker *sse.Broker) *Service {
	return &Service{q: q, broker: broker}
}

func (s *Service) CreateCall(ctx context.Context, req *restaurantv1.CreateCallRequest) (*restaurantv1.ServiceCall, error) {
	if req.GetVenueId() == "" || req.GetTableLabel() == "" {
		return nil, status.Error(codes.InvalidArgument, "venue_id and table_label are required")
	}
	row, err := s.q.CreateServiceCall(ctx, dbstore.CreateServiceCallParams{
		VenueID:    req.GetVenueId(),
		TableLabel: req.GetTableLabel(),
	})
	if err != nil {
		return nil, status.Errorf(codes.Internal, "create call: %v", err)
	}
	call := toProto(row)
	s.publish(req.GetVenueId(), "call.created", call)
	return call, nil
}

func (s *Service) AcceptCall(ctx context.Context, req *restaurantv1.AcceptCallRequest) (*restaurantv1.ServiceCall, error) {
	if req.GetWaiterName() == "" {
		return nil, status.Error(codes.InvalidArgument, "waiter_name is required")
	}
	id, err := parseUUID(req.GetCallId())
	if err != nil {
		return nil, status.Error(codes.InvalidArgument, "call_id must be a valid UUID")
	}
	waiter := req.GetWaiterName()
	row, err := s.q.AcceptServiceCall(ctx, dbstore.AcceptServiceCallParams{
		VenueID:    req.GetVenueId(),
		ID:         id,
		AcceptedBy: &waiter,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		// The row either does not exist or was already claimed by another
		// waiter: the atomic UPDATE matched nothing. This is how exactly one
		// waiter wins a contested call.
		return nil, status.Error(codes.FailedPrecondition, "call is no longer waiting")
	}
	if err != nil {
		return nil, status.Errorf(codes.Internal, "accept call: %v", err)
	}
	call := toProto(row)
	s.publish(req.GetVenueId(), "call.accepted", call)
	return call, nil
}

func (s *Service) ServeCall(ctx context.Context, req *restaurantv1.ServeCallRequest) (*restaurantv1.ServiceCall, error) {
	id, err := parseUUID(req.GetCallId())
	if err != nil {
		return nil, status.Error(codes.InvalidArgument, "call_id must be a valid UUID")
	}
	row, err := s.q.ServeServiceCall(ctx, dbstore.ServeServiceCallParams{
		VenueID: req.GetVenueId(),
		ID:      id,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		// Not found, or not in an 'accepted' state — only accepted calls can be served.
		return nil, status.Error(codes.FailedPrecondition, "call is not in an accepted state")
	}
	if err != nil {
		return nil, status.Errorf(codes.Internal, "serve call: %v", err)
	}
	call := toProto(row)
	s.publish(req.GetVenueId(), "call.served", call)
	return call, nil
}

func (s *Service) ListActiveCalls(ctx context.Context, req *restaurantv1.ListActiveCallsRequest) (*restaurantv1.ListActiveCallsResponse, error) {
	rows, err := s.q.ListActiveServiceCalls(ctx, req.GetVenueId())
	if err != nil {
		return nil, status.Errorf(codes.Internal, "list calls: %v", err)
	}
	calls := make([]*restaurantv1.ServiceCall, 0, len(rows))
	for _, r := range rows {
		calls = append(calls, toProto(r))
	}
	return &restaurantv1.ListActiveCallsResponse{Calls: calls}, nil
}

// publish encodes the call the same way the gateway does (protojson) so SSE
// clients and request/response clients see identical shapes.
func (s *Service) publish(venueID, eventType string, call *restaurantv1.ServiceCall) {
	callJSON, err := protojson.Marshal(call)
	if err != nil {
		return
	}
	payload, err := json.Marshal(struct {
		Type string          `json:"type"`
		Call json.RawMessage `json:"call"`
	}{Type: eventType, Call: callJSON})
	if err != nil {
		return
	}
	s.broker.Publish(venueID, payload)
}

func toProto(r dbstore.ServiceCall) *restaurantv1.ServiceCall {
	call := &restaurantv1.ServiceCall{
		Id:         uuidString(r.ID),
		VenueId:    r.VenueID,
		TableLabel: r.TableLabel,
		Status:     r.Status,
	}
	if r.AcceptedBy != nil {
		call.AcceptedBy = *r.AcceptedBy
	}
	if r.CreatedAt.Valid {
		call.CreatedAt = timestamppb.New(r.CreatedAt.Time)
	}
	if r.AcceptedAt.Valid {
		call.AcceptedAt = timestamppb.New(r.AcceptedAt.Time)
	}
	return call
}

func uuidString(u pgtype.UUID) string {
	if !u.Valid {
		return ""
	}
	b := u.Bytes
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[0:4], b[4:6], b[6:8], b[8:10], b[10:16])
}

func parseUUID(s string) (pgtype.UUID, error) {
	var u pgtype.UUID
	clean := strings.ReplaceAll(s, "-", "")
	if len(clean) != 32 {
		return u, fmt.Errorf("invalid uuid length")
	}
	b, err := hex.DecodeString(clean)
	if err != nil {
		return u, err
	}
	copy(u.Bytes[:], b)
	u.Valid = true
	return u, nil
}
