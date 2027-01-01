package main

import (
	"bytes"
	"io"
	"net/http"
	"net/http/httptest"
	"regexp"
	"slices"
	"strings"
	"sync"
	"testing"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/getkin/kin-openapi/openapi3filter"
	"github.com/getkin/kin-openapi/routers"
	"github.com/getkin/kin-openapi/routers/legacy"
	"github.com/gin-gonic/gin"
)

const apiPrefix = "/api"

type apiContract struct {
	doc    *openapi3.T
	router routers.Router
}

var loadContract = sync.OnceValues(func() (apiContract, error) {
	doc, err := openapi3.NewLoader().LoadFromFile("../../../api/openapi.yaml")
	if err != nil {
		return apiContract{}, err
	}

	router, err := legacy.NewRouter(doc)

	return apiContract{
		doc:    doc,
		router: router,
	}, err
})

// checkContract fails the test when an answer of the API is not the one api/openapi.yaml promises.
// Every request of a site goes through here, so each test of the API also tests the contract.
func checkContract(t *testing.T, r *http.Request, w *httptest.ResponseRecorder) {
	t.Helper()

	if !strings.HasPrefix(r.URL.Path, apiPrefix+"/") {
		return
	}

	contract, err := loadContract()
	if err != nil {
		t.Fatal(err)
	}

	route, params, err := contract.router.FindRoute(r)
	if err != nil {
		// Tests also ask for addresses that do not exist
		if w.Code < http.StatusBadRequest {
			t.Errorf("%s %s answers %d but is not in openapi.yaml", r.Method, r.URL.Path, w.Code)
		}

		return
	}

	options := &openapi3filter.Options{IncludeResponseStatus: true}

	err = openapi3filter.ValidateResponse(r.Context(), &openapi3filter.ResponseValidationInput{
		RequestValidationInput: &openapi3filter.RequestValidationInput{
			Request:    r,
			PathParams: params,
			Route:      route,
			Options:    options,
		},
		Status:  w.Code,
		Header:  w.Header(),
		Body:    io.NopCloser(bytes.NewReader(w.Body.Bytes())),
		Options: options,
	})
	if err != nil {
		t.Errorf("%s %s breaks openapi.yaml: %v", r.Method, r.URL.Path, err)
	}
}

func TestRoutes_SameAsOpenAPI(t *testing.T) {
	contract, err := loadContract()
	if err != nil {
		t.Fatal(err)
	}

	var promised, served []string

	for path, item := range contract.doc.Paths.Map() {
		for method := range item.Operations() {
			promised = append(promised, method+" "+apiPrefix+path)
		}
	}

	parameter := regexp.MustCompile(`:(\w+)`)

	for _, route := range newSite(t).handler.(*gin.Engine).Routes() {
		if strings.HasPrefix(route.Path, apiPrefix+"/") {
			served = append(served, route.Method+" "+parameter.ReplaceAllString(route.Path, "{$1}"))
		}
	}

	for _, route := range promised {
		if !slices.Contains(served, route) {
			t.Errorf("%s is in openapi.yaml but the server does not have it", route)
		}
	}

	for _, route := range served {
		if !slices.Contains(promised, route) {
			t.Errorf("%s is served but is not in openapi.yaml", route)
		}
	}
}
