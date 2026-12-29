var __isLgWebOsNative = (typeof window.webOS !== 'undefined' || (navigator.userAgent || '').toLowerCase().indexOf('web0s') !== -1 || (navigator.userAgent || '').toLowerCase().indexOf('webos') !== -1);

/* Chrome 38 / LG webOS 3.0 DOM & ES6 Polyfills */
if (window.NodeList && !NodeList.prototype.forEach) {
  NodeList.prototype.forEach = Array.prototype.forEach;
}
if (window.HTMLCollection && !HTMLCollection.prototype.forEach) {
  HTMLCollection.prototype.forEach = Array.prototype.forEach;
}
if (typeof Object.values !== 'function') {
  Object.values = function(o) { var a = []; for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) a.push(o[k]); return a; };
}
if (typeof Object.entries !== 'function') {
  Object.entries = function(o) { var a = []; for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) a.push([k, o[k]]); return a; };
}
if (typeof String.prototype.startsWith !== 'function') {
  String.prototype.startsWith = function(s, p) { return this.substr(p || 0, s.length) === s; };
}
if (typeof String.prototype.endsWith !== 'function') {
  String.prototype.endsWith = function(s, l) { if (l === undefined || l > this.length) l = this.length; return this.substring(l - s.length, l) === s; };
}

/**
 * Copyright (c) 2014-present, Facebook, Inc.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

var runtime = (function (exports) {
  "use strict";

  var Op = Object.prototype;
  var hasOwn = Op.hasOwnProperty;
  var defineProperty = Object.defineProperty || function (obj, key, desc) { obj[key] = desc.value; };
  var undefined; // More compressible than void 0.
  var $Symbol = typeof Symbol === "function" ? Symbol : {};
  var iteratorSymbol = $Symbol.iterator || "@@iterator";
  var asyncIteratorSymbol = $Symbol.asyncIterator || "@@asyncIterator";
  var toStringTagSymbol = $Symbol.toStringTag || "@@toStringTag";

  function define(obj, key, value) {
    Object.defineProperty(obj, key, {
      value: value,
      enumerable: true,
      configurable: true,
      writable: true
    });
    return obj[key];
  }
  try {
    // IE 8 has a broken Object.defineProperty that only works on DOM objects.
    define({}, "");
  } catch (err) {
    define = function(obj, key, value) {
      return obj[key] = value;
    };
  }

  function wrap(innerFn, outerFn, self, tryLocsList) {
    // If outerFn provided and outerFn.prototype is a Generator, then outerFn.prototype instanceof Generator.
    var protoGenerator = outerFn && outerFn.prototype instanceof Generator ? outerFn : Generator;
    var generator = Object.create(protoGenerator.prototype);
    var context = new Context(tryLocsList || []);

    // The ._invoke method unifies the implementations of the .next,
    // .throw, and .return methods.
    defineProperty(generator, "_invoke", { value: makeInvokeMethod(innerFn, self, context) });

    return generator;
  }
  exports.wrap = wrap;

  // Try/catch helper to minimize deoptimizations. Returns a completion
  // record like context.tryEntries[i].completion. This interface could
  // have been (and was previously) designed to take a closure to be
  // invoked without arguments, but in all the cases we care about we
  // already have an existing method we want to call, so there's no need
  // to create a new function object. We can even get away with assuming
  // the method takes exactly one argument, since that happens to be true
  // in every case, so we don't have to touch the arguments object. The
  // only additional allocation required is the completion record, which
  // has a stable shape and so hopefully should be cheap to allocate.
  function tryCatch(fn, obj, arg) {
    try {
      return { type: "normal", arg: fn.call(obj, arg) };
    } catch (err) {
      return { type: "throw", arg: err };
    }
  }

  var GenStateSuspendedStart = "suspendedStart";
  var GenStateSuspendedYield = "suspendedYield";
  var GenStateExecuting = "executing";
  var GenStateCompleted = "completed";

  // Returning this object from the innerFn has the same effect as
  // breaking out of the dispatch switch statement.
  var ContinueSentinel = {};

  // Dummy constructor functions that we use as the .constructor and
  // .constructor.prototype properties for functions that return Generator
  // objects. For full spec compliance, you may wish to configure your
  // minifier not to mangle the names of these two functions.
  function Generator() {}
  function GeneratorFunction() {}
  function GeneratorFunctionPrototype() {}

  // This is a polyfill for %IteratorPrototype% for environments that
  // don't natively support it.
  var IteratorPrototype = {};
  define(IteratorPrototype, iteratorSymbol, function () {
    return this;
  });

  var getProto = Object.getPrototypeOf;
  var NativeIteratorPrototype = getProto && getProto(getProto(values([])));
  if (NativeIteratorPrototype &&
      NativeIteratorPrototype !== Op &&
      hasOwn.call(NativeIteratorPrototype, iteratorSymbol)) {
    // This environment has a native %IteratorPrototype%; use it instead
    // of the polyfill.
    IteratorPrototype = NativeIteratorPrototype;
  }

  var Gp = GeneratorFunctionPrototype.prototype =
    Generator.prototype = Object.create(IteratorPrototype);
  GeneratorFunction.prototype = GeneratorFunctionPrototype;
  defineProperty(Gp, "constructor", { value: GeneratorFunctionPrototype, configurable: true });
  defineProperty(
    GeneratorFunctionPrototype,
    "constructor",
    { value: GeneratorFunction, configurable: true }
  );
  GeneratorFunction.displayName = define(
    GeneratorFunctionPrototype,
    toStringTagSymbol,
    "GeneratorFunction"
  );

  // Helper for defining the .next, .throw, and .return methods of the
  // Iterator interface in terms of a single ._invoke method.
  function defineIteratorMethods(prototype) {
    ["next", "throw", "return"].forEach(function(method) {
      define(prototype, method, function(arg) {
        return this._invoke(method, arg);
      });
    });
  }

  exports.isGeneratorFunction = function(genFun) {
    var ctor = typeof genFun === "function" && genFun.constructor;
    return ctor
      ? ctor === GeneratorFunction ||
        // For the native GeneratorFunction constructor, the best we can
        // do is to check its .name property.
        (ctor.displayName || ctor.name) === "GeneratorFunction"
      : false;
  };

  exports.mark = function(genFun) {
    if (Object.setPrototypeOf) {
      Object.setPrototypeOf(genFun, GeneratorFunctionPrototype);
    } else {
      genFun.__proto__ = GeneratorFunctionPrototype;
      define(genFun, toStringTagSymbol, "GeneratorFunction");
    }
    genFun.prototype = Object.create(Gp);
    return genFun;
  };

  // Within the body of any async function, `await x` is transformed to
  // `yield regeneratorRuntime.awrap(x)`, so that the runtime can test
  // `hasOwn.call(value, "__await")` to determine if the yielded value is
  // meant to be awaited.
  exports.awrap = function(arg) {
    return { __await: arg };
  };

  function AsyncIterator(generator, PromiseImpl) {
    function invoke(method, arg, resolve, reject) {
      var record = tryCatch(generator[method], generator, arg);
      if (record.type === "throw") {
        reject(record.arg);
      } else {
        var result = record.arg;
        var value = result.value;
        if (value &&
            typeof value === "object" &&
            hasOwn.call(value, "__await")) {
          return PromiseImpl.resolve(value.__await).then(function(value) {
            invoke("next", value, resolve, reject);
          }, function(err) {
            invoke("throw", err, resolve, reject);
          });
        }

        return PromiseImpl.resolve(value).then(function(unwrapped) {
          // When a yielded Promise is resolved, its final value becomes
          // the .value of the Promise<{value,done}> result for the
          // current iteration.
          result.value = unwrapped;
          resolve(result);
        }, function(error) {
          // If a rejected Promise was yielded, throw the rejection back
          // into the async generator function so it can be handled there.
          return invoke("throw", error, resolve, reject);
        });
      }
    }

    var previousPromise;

    function enqueue(method, arg) {
      function callInvokeWithMethodAndArg() {
        return new PromiseImpl(function(resolve, reject) {
          invoke(method, arg, resolve, reject);
        });
      }

      return previousPromise =
        // If enqueue has been called before, then we want to wait until
        // all previous Promises have been resolved before calling invoke,
        // so that results are always delivered in the correct order. If
        // enqueue has not been called before, then it is important to
        // call invoke immediately, without waiting on a callback to fire,
        // so that the async generator function has the opportunity to do
        // any necessary setup in a predictable way. This predictability
        // is why the Promise constructor synchronously invokes its
        // executor callback, and why async functions synchronously
        // execute code before the first await. Since we implement simple
        // async functions in terms of async generators, it is especially
        // important to get this right, even though it requires care.
        previousPromise ? previousPromise.then(
          callInvokeWithMethodAndArg,
          // Avoid propagating failures to Promises returned by later
          // invocations of the iterator.
          callInvokeWithMethodAndArg
        ) : callInvokeWithMethodAndArg();
    }

    // Define the unified helper method that is used to implement .next,
    // .throw, and .return (see defineIteratorMethods).
    defineProperty(this, "_invoke", { value: enqueue });
  }

  defineIteratorMethods(AsyncIterator.prototype);
  define(AsyncIterator.prototype, asyncIteratorSymbol, function () {
    return this;
  });
  exports.AsyncIterator = AsyncIterator;

  // Note that simple async functions are implemented on top of
  // AsyncIterator objects; they just return a Promise for the value of
  // the final result produced by the iterator.
  exports.async = function(innerFn, outerFn, self, tryLocsList, PromiseImpl) {
    if (PromiseImpl === void 0) PromiseImpl = Promise;

    var iter = new AsyncIterator(
      wrap(innerFn, outerFn, self, tryLocsList),
      PromiseImpl
    );

    return exports.isGeneratorFunction(outerFn)
      ? iter // If outerFn is a generator, return the full iterator.
      : iter.next().then(function(result) {
          return result.done ? result.value : iter.next();
        });
  };

  function makeInvokeMethod(innerFn, self, context) {
    var state = GenStateSuspendedStart;

    return function invoke(method, arg) {
      if (state === GenStateExecuting) {
        throw new Error("Generator is already running");
      }

      if (state === GenStateCompleted) {
        if (method === "throw") {
          throw arg;
        }

        // Be forgiving, per GeneratorResume behavior specified since ES2015:
        // ES2015 spec, step 3: https://262.ecma-international.org/6.0/#sec-generatorresume
        // Latest spec, step 2: https://tc39.es/ecma262/#sec-generatorresume
        return doneResult();
      }

      context.method = method;
      context.arg = arg;

      while (true) {
        var delegate = context.delegate;
        if (delegate) {
          var delegateResult = maybeInvokeDelegate(delegate, context);
          if (delegateResult) {
            if (delegateResult === ContinueSentinel) continue;
            return delegateResult;
          }
        }

        if (context.method === "next") {
          // Setting context._sent for legacy support of Babel's
          // function.sent implementation.
          context.sent = context._sent = context.arg;

        } else if (context.method === "throw") {
          if (state === GenStateSuspendedStart) {
            state = GenStateCompleted;
            throw context.arg;
          }

          context.dispatchException(context.arg);

        } else if (context.method === "return") {
          context.abrupt("return", context.arg);
        }

        state = GenStateExecuting;

        var record = tryCatch(innerFn, self, context);
        if (record.type === "normal") {
          // If an exception is thrown from innerFn, we leave state ===
          // GenStateExecuting and loop back for another invocation.
          state = context.done
            ? GenStateCompleted
            : GenStateSuspendedYield;

          if (record.arg === ContinueSentinel) {
            continue;
          }

          return {
            value: record.arg,
            done: context.done
          };

        } else if (record.type === "throw") {
          state = GenStateCompleted;
          // Dispatch the exception by looping back around to the
          // context.dispatchException(context.arg) call above.
          context.method = "throw";
          context.arg = record.arg;
        }
      }
    };
  }

  // Call delegate.iterator[context.method](context.arg) and handle the
  // result, either by returning a { value, done } result from the
  // delegate iterator, or by modifying context.method and context.arg,
  // setting context.delegate to null, and returning the ContinueSentinel.
  function maybeInvokeDelegate(delegate, context) {
    var methodName = context.method;
    var method = delegate.iterator[methodName];
    if (method === undefined) {
      // A .throw or .return when the delegate iterator has no .throw
      // method, or a missing .next method, always terminate the
      // yield* loop.
      context.delegate = null;

      // Note: ["return"] must be used for ES3 parsing compatibility.
      if (methodName === "throw" && delegate.iterator["return"]) {
        // If the delegate iterator has a return method, give it a
        // chance to clean up.
        context.method = "return";
        context.arg = undefined;
        maybeInvokeDelegate(delegate, context);

        if (context.method === "throw") {
          // If maybeInvokeDelegate(context) changed context.method from
          // "return" to "throw", let that override the TypeError below.
          return ContinueSentinel;
        }
      }
      if (methodName !== "return") {
        context.method = "throw";
        context.arg = new TypeError(
          "The iterator does not provide a '" + methodName + "' method");
      }

      return ContinueSentinel;
    }

    var record = tryCatch(method, delegate.iterator, context.arg);

    if (record.type === "throw") {
      context.method = "throw";
      context.arg = record.arg;
      context.delegate = null;
      return ContinueSentinel;
    }

    var info = record.arg;

    if (! info) {
      context.method = "throw";
      context.arg = new TypeError("iterator result is not an object");
      context.delegate = null;
      return ContinueSentinel;
    }

    if (info.done) {
      // Assign the result of the finished delegate to the temporary
      // variable specified by delegate.resultName (see delegateYield).
      context[delegate.resultName] = info.value;

      // Resume execution at the desired location (see delegateYield).
      context.next = delegate.nextLoc;

      // If context.method was "throw" but the delegate handled the
      // exception, let the outer generator proceed normally. If
      // context.method was "next", forget context.arg since it has been
      // "consumed" by the delegate iterator. If context.method was
      // "return", allow the original .return call to continue in the
      // outer generator.
      if (context.method !== "return") {
        context.method = "next";
        context.arg = undefined;
      }

    } else {
      // Re-yield the result returned by the delegate method.
      return info;
    }

    // The delegate iterator is finished, so forget it and continue with
    // the outer generator.
    context.delegate = null;
    return ContinueSentinel;
  }

  // Define Generator.prototype.{next,throw,return} in terms of the
  // unified ._invoke helper method.
  defineIteratorMethods(Gp);

  define(Gp, toStringTagSymbol, "Generator");

  // A Generator should always return itself as the iterator object when the
  // @@iterator function is called on it. Some browsers' implementations of the
  // iterator prototype chain incorrectly implement this, causing the Generator
  // object to not be returned from this call. This ensures that doesn't happen.
  // See https://github.com/facebook/regenerator/issues/274 for more details.
  define(Gp, iteratorSymbol, function() {
    return this;
  });

  define(Gp, "toString", function() {
    return "[object Generator]";
  });

  function pushTryEntry(locs) {
    var entry = { tryLoc: locs[0] };

    if (1 in locs) {
      entry.catchLoc = locs[1];
    }

    if (2 in locs) {
      entry.finallyLoc = locs[2];
      entry.afterLoc = locs[3];
    }

    this.tryEntries.push(entry);
  }

  function resetTryEntry(entry) {
    var record = entry.completion || {};
    record.type = "normal";
    delete record.arg;
    entry.completion = record;
  }

  function Context(tryLocsList) {
    // The root entry object (effectively a try statement without a catch
    // or a finally block) gives us a place to store values thrown from
    // locations where there is no enclosing try statement.
    this.tryEntries = [{ tryLoc: "root" }];
    tryLocsList.forEach(pushTryEntry, this);
    this.reset(true);
  }

  exports.keys = function(val) {
    var object = Object(val);
    var keys = [];
    for (var key in object) {
      keys.push(key);
    }
    keys.reverse();

    // Rather than returning an object with a next method, we keep
    // things simple and return the next function itself.
    return function next() {
      while (keys.length) {
        var key = keys.pop();
        if (key in object) {
          next.value = key;
          next.done = false;
          return next;
        }
      }

      // To avoid creating an additional object, we just hang the .value
      // and .done properties off the next function object itself. This
      // also ensures that the minifier will not anonymize the function.
      next.done = true;
      return next;
    };
  };

  function values(iterable) {
    if (iterable != null) {
      var iteratorMethod = iterable[iteratorSymbol];
      if (iteratorMethod) {
        return iteratorMethod.call(iterable);
      }

      if (typeof iterable.next === "function") {
        return iterable;
      }

      if (!isNaN(iterable.length)) {
        var i = -1, next = function next() {
          while (++i < iterable.length) {
            if (hasOwn.call(iterable, i)) {
              next.value = iterable[i];
              next.done = false;
              return next;
            }
          }

          next.value = undefined;
          next.done = true;

          return next;
        };

        return next.next = next;
      }
    }

    throw new TypeError(typeof iterable + " is not iterable");
  }
  exports.values = values;

  function doneResult() {
    return { value: undefined, done: true };
  }

  Context.prototype = {
    constructor: Context,

    reset: function(skipTempReset) {
      this.prev = 0;
      this.next = 0;
      // Resetting context._sent for legacy support of Babel's
      // function.sent implementation.
      this.sent = this._sent = undefined;
      this.done = false;
      this.delegate = null;

      this.method = "next";
      this.arg = undefined;

      this.tryEntries.forEach(resetTryEntry);

      if (!skipTempReset) {
        for (var name in this) {
          // Not sure about the optimal order of these conditions:
          if (name.charAt(0) === "t" &&
              hasOwn.call(this, name) &&
              !isNaN(+name.slice(1))) {
            this[name] = undefined;
          }
        }
      }
    },

    stop: function() {
      this.done = true;

      var rootEntry = this.tryEntries[0];
      var rootRecord = rootEntry.completion;
      if (rootRecord.type === "throw") {
        throw rootRecord.arg;
      }

      return this.rval;
    },

    dispatchException: function(exception) {
      if (this.done) {
        throw exception;
      }

      var context = this;
      function handle(loc, caught) {
        record.type = "throw";
        record.arg = exception;
        context.next = loc;

        if (caught) {
          // If the dispatched exception was caught by a catch block,
          // then let that catch block handle the exception normally.
          context.method = "next";
          context.arg = undefined;
        }

        return !! caught;
      }

      for (var i = this.tryEntries.length - 1; i >= 0; --i) {
        var entry = this.tryEntries[i];
        var record = entry.completion;

        if (entry.tryLoc === "root") {
          // Exception thrown outside of any try block that could handle
          // it, so set the completion value of the entire function to
          // throw the exception.
          return handle("end");
        }

        if (entry.tryLoc <= this.prev) {
          var hasCatch = hasOwn.call(entry, "catchLoc");
          var hasFinally = hasOwn.call(entry, "finallyLoc");

          if (hasCatch && hasFinally) {
            if (this.prev < entry.catchLoc) {
              return handle(entry.catchLoc, true);
            } else if (this.prev < entry.finallyLoc) {
              return handle(entry.finallyLoc);
            }

          } else if (hasCatch) {
            if (this.prev < entry.catchLoc) {
              return handle(entry.catchLoc, true);
            }

          } else if (hasFinally) {
            if (this.prev < entry.finallyLoc) {
              return handle(entry.finallyLoc);
            }

          } else {
            throw new Error("try statement without catch or finally");
          }
        }
      }
    },

    abrupt: function(type, arg) {
      for (var i = this.tryEntries.length - 1; i >= 0; --i) {
        var entry = this.tryEntries[i];
        if (entry.tryLoc <= this.prev &&
            hasOwn.call(entry, "finallyLoc") &&
            this.prev < entry.finallyLoc) {
          var finallyEntry = entry;
          break;
        }
      }

      if (finallyEntry &&
          (type === "break" ||
           type === "continue") &&
          finallyEntry.tryLoc <= arg &&
          arg <= finallyEntry.finallyLoc) {
        // Ignore the finally entry if control is not jumping to a
        // location outside the try/catch block.
        finallyEntry = null;
      }

      var record = finallyEntry ? finallyEntry.completion : {};
      record.type = type;
      record.arg = arg;

      if (finallyEntry) {
        this.method = "next";
        this.next = finallyEntry.finallyLoc;
        return ContinueSentinel;
      }

      return this.complete(record);
    },

    complete: function(record, afterLoc) {
      if (record.type === "throw") {
        throw record.arg;
      }

      if (record.type === "break" ||
          record.type === "continue") {
        this.next = record.arg;
      } else if (record.type === "return") {
        this.rval = this.arg = record.arg;
        this.method = "return";
        this.next = "end";
      } else if (record.type === "normal" && afterLoc) {
        this.next = afterLoc;
      }

      return ContinueSentinel;
    },

    finish: function(finallyLoc) {
      for (var i = this.tryEntries.length - 1; i >= 0; --i) {
        var entry = this.tryEntries[i];
        if (entry.finallyLoc === finallyLoc) {
          this.complete(entry.completion, entry.afterLoc);
          resetTryEntry(entry);
          return ContinueSentinel;
        }
      }
    },

    "catch": function(tryLoc) {
      for (var i = this.tryEntries.length - 1; i >= 0; --i) {
        var entry = this.tryEntries[i];
        if (entry.tryLoc === tryLoc) {
          var record = entry.completion;
          if (record.type === "throw") {
            var thrown = record.arg;
            resetTryEntry(entry);
          }
          return thrown;
        }
      }

      // The context.catch method must only be called with a location
      // argument that corresponds to a known catch block.
      throw new Error("illegal catch attempt");
    },

    delegateYield: function(iterable, resultName, nextLoc) {
      this.delegate = {
        iterator: values(iterable),
        resultName: resultName,
        nextLoc: nextLoc
      };

      if (this.method === "next") {
        // Deliberately forget the last sent value so that we don't
        // accidentally pass it on to the delegate.
        this.arg = undefined;
      }

      return ContinueSentinel;
    }
  };

  // Regardless of whether this script is executing as a CommonJS module
  // or not, return the runtime object so that we can declare the variable
  // regeneratorRuntime in the outer scope, which allows this module to be
  // injected easily by `bin/regenerator --include-runtime script.js`.
  return exports;

}(
  // If this script is executing as a CommonJS module, use module.exports
  // as the regeneratorRuntime namespace. Otherwise create a new empty
  // object. Either way, the resulting object will be used to initialize
  // the regeneratorRuntime variable at the top of this file.
  typeof module === "object" ? module.exports : {}
));

try {
  regeneratorRuntime = runtime;
} catch (accidentalStrictMode) {
  // This module should not be running in strict mode, so the above
  // assignment should always work unless something is misconfigured. Just
  // in case runtime.js accidentally runs in strict mode, in modern engines
  // we can explicitly access globalThis. In older engines we can escape
  // strict mode using a global Function call. This could conceivably fail
  // if a Content Security Policy forbids using Function, but in that case
  // the proper solution is to fix the accidental strict mode problem. If
  // you've misconfigured your bundler to force strict mode and applied a
  // CSP to forbid Function, and you're not willing to fix either of those
  // problems, please detail your unique predicament in a GitHub issue.
  if (typeof globalThis === "object") {
    globalThis.regeneratorRuntime = runtime;
  } else {
    Function("r", "regeneratorRuntime = r")(runtime);
  }
}

;
function _slicedToArray(e, i) { return _iterableToArrayLimit(e, i) || _unsupportedIterableToArray(e, i) || _nonIterableRest(); }
function _nonIterableRest() { throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); }
function _iterableToArrayLimit(r, l) { var t = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"]; if (Array.isArray(r) && (null == t || t === ("undefined" != typeof Symbol && [][Symbol.iterator]) || t === []["@@iterator"])) return r; if (null != t) { var e, n, i, a, o = [], u = !0, f = !1; try { if (i = (t = t.call(r)).next, 0 === l) { if (Object(t) !== t) return; u = !1; } else for (; !(u = (e = i.call(t)).done) && (o.push(e.value), o.length !== l); u = !0); } catch (r) { f = !0, n = r; } finally { try { if (!u && null != (a = t["return"]) && (a = a.call(t), Object(a) !== a)) return; } finally { if (f) throw n; } } return o; } }
function _typeof(o) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) { return typeof o; } : function (o) { return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o; }, _typeof(o); }
function _createForOfIteratorHelper(e, t) { var _n = "undefined" != typeof Symbol && e[Symbol.iterator] || e["@@iterator"]; if (!_n) { if (Array.isArray(e) || (_n = _unsupportedIterableToArray(e)) || t && e && "number" == typeof e.length) { _n && (e = _n); var o = 0, F = function F() {}; return { s: F, n: function n() { return o >= e.length ? { done: !0 } : { done: !1, value: e[o++] }; }, e: function e(r) { throw r; }, f: F }; } throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); } var a, i, u = !0; return { s: function s() { _n = _n.call(e); }, n: function n() { u = !0; var r = _n.next(); return r.done ? { done: !0 } : { value: r.value, done: u = !1 }; }, e: function e(r) { a = !0, i = r; }, f: function f() { try { if (!u) { var r = _n["return"]; if (null != r && (r = r.call(_n), Object(r) !== r)) throw TypeError("iterator result is not an object"); } } finally { if (a) throw i; } } }; }
function _unsupportedIterableToArray(t, e) { if (t) { if ("string" == typeof t) return _arrayLikeToArray(t, e); var o = {}.toString.call(t).slice(8, -1); return "Object" === o && t.constructor && (o = t.constructor.name), "Map" === o || "Set" === o ? Array.from(t) : "Arguments" === o || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(o) ? _arrayLikeToArray(t, e) : void 0; } }
function _arrayLikeToArray(r, a) { (null == a || a > r.length) && (a = r.length); for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e]; return n; }
function _regenerator() { var r, e, o = "function" == typeof Symbol ? Symbol : {}, n = o.iterator || "@@iterator", a = o.toStringTag || "@@toStringTag"; function i(o, n, a, i) { var u = n && n.prototype instanceof Generator ? n : Generator, f = Object.create(u.prototype); return _regeneratorDefine2(f, "_invoke", function (t, o, n) { var a, i, u, f = 0, p = n || [], y = !1, G = { p: 0, n: 0, v: r, a: l, f: l.bind(r, 4), d: function d(t, e) { return a = t, i = 0, u = r, G.n = e, c; } }; function l(t, o) { for (i = t, u = o, e = 0; !y && f && !n && e < p.length; e++) { var n, a = p[e], l = G.p, F = a[2]; t > 3 ? (n = F === o) && (u = a[(i = a[4]) ? 5 : (i = 3, 3)], a[4] = a[5] = r) : a[0] <= l && ((n = t < 2 && l < a[1]) ? (i = 0, G.v = o, G.n = a[1]) : l < F && (n = t < 3 || a[0] > o || o > F) && (a[4] = t, a[5] = o, G.n = F, i = 0)); } if (n || t > 1) return c; throw y = !0, o; } return function (n, p, F) { if (f > 1) throw TypeError("Generator is already running"); for (y && 1 === p && l(p, F), i = p, u = F; (e = i < 2 ? r : u) || !y;) { a || (i ? (i > 1 && (G.n = i < 3 ? -1 : u), l(i, u)) : G.v = u); try { if (f = 2, a) { if (i || (n = "next"), e = a[n]) { if (!(e = e.call(a, u))) throw TypeError("iterator result is not an object"); if (!e.done) return e; u = e.value, i < 2 && (i = 0); } else 1 === i && (e = a["return"]) && e.call(a), i < 2 && (u = TypeError("The iterator does not provide a '" + n + "' method"), i = 1); a = r; } else if ((e = (y = G.n < 0) ? u : t.call(o, G)) !== c) break; } catch (t) { a = r, i = 1, u = t; } finally { f = 1; } } return { value: e, done: y }; }; }(o, a, i), !0), f; } var c = {}; function Generator() {} function GeneratorFunction() {} function GeneratorFunctionPrototype() {} e = Object.getPrototypeOf; var u = [][n] ? e(e([][n]())) : (_regeneratorDefine2(e = {}, n, function () { return this; }), e), f = GeneratorFunctionPrototype.prototype = Generator.prototype = Object.create(u); function p(r) { return Object.setPrototypeOf ? Object.setPrototypeOf(r, GeneratorFunctionPrototype) : (r.__proto__ = GeneratorFunctionPrototype, _regeneratorDefine2(r, a, "GeneratorFunction")), r.prototype = Object.create(f), r; } return GeneratorFunction.prototype = GeneratorFunctionPrototype, _regeneratorDefine2(f, "constructor", GeneratorFunctionPrototype), _regeneratorDefine2(GeneratorFunctionPrototype, "constructor", GeneratorFunction), GeneratorFunction.displayName = "GeneratorFunction", _regeneratorDefine2(GeneratorFunctionPrototype, a, "GeneratorFunction"), _regeneratorDefine2(f), _regeneratorDefine2(f, a, "Generator"), _regeneratorDefine2(f, n, function () { return this; }), _regeneratorDefine2(f, "toString", function () { return "[object Generator]"; }), (_regenerator = function _regenerator() { return { w: i, m: p }; })(); }
function _regeneratorDefine2(e, r, n, t) { var i = Object.defineProperty; try { i({}, "", {}); } catch (e) { i = 0; } _regeneratorDefine2 = function _regeneratorDefine(e, r, n, t) { function o(r, n) { _regeneratorDefine2(e, r, function (e) { return this._invoke(r, n, e); }); } r ? i ? i(e, r, { value: n, enumerable: !t, configurable: !t, writable: !t }) : e[r] = n : (o("next", 0), o("throw", 1), o("return", 2)); }, _regeneratorDefine2(e, r, n, t); }
window.onerror = function (msg, src, line) {
  try {
    var b = document.getElementById('loginMsg');
    if (b) {
      b.style.color = '#facc15';
      b.textContent = 'TV Notice: ' + msg + ' (L' + line + ')';
    }
  } catch (e) {}
};
if (typeof window.Promise === 'undefined') {
  window.Promise = function (fn) {
    var st = 'pending',
      val,
      cbs = [];
    function done(s, v) {
      if (st !== 'pending') return;
      st = s;
      val = v;
      setTimeout(function () {
        for (var i = 0; i < cbs.length; i++) handle(cbs[i]);
        cbs = [];
      }, 0);
    }
    function handle(h) {
      if (st === 'pending') {
        cbs.push(h);
        return;
      }
      var cb = st === 'fulfilled' ? h.ok : h.err;
      if (!cb) {
        (st === 'fulfilled' ? h.res : h.rej)(val);
        return;
      }
      try {
        h.res(cb(val));
      } catch (e) {
        h.rej(e);
      }
    }
    this.then = function (ok, err) {
      return new Promise(function (res, rej) {
        handle({
          ok: ok,
          err: err,
          res: res,
          rej: rej
        });
      });
    };
    this['catch'] = function (err) {
      return this.then(null, err);
    };
    try {
      fn(function (v) {
        if (v && typeof v.then === 'function') v.then(function (x) {
          done('fulfilled', x);
        }, function (e) {
          done('rejected', e);
        });else done('fulfilled', v);
      }, function (e) {
        done('rejected', e);
      });
    } catch (e) {
      done('rejected', e);
    }
  };
  Promise.resolve = function (v) {
    return new Promise(function (r) {
      r(v);
    });
  };
  Promise.reject = function (e) {
    return new Promise(function (_, j) {
      j(e);
    });
  };
  Promise.all = function (arr) {
    return new Promise(function (res, rej) {
      if (!arr || !arr.length) return res([]);
      var out = [],
        rem = arr.length;
      for (var i = 0; i < arr.length; i++) (function (idx) {
        Promise.resolve(arr[idx]).then(function (v) {
          out[idx] = v;
          if (--rem === 0) res(out);
        }, rej);
      })(i);
    });
  };
}
if (typeof window.fetch === 'undefined') {
  window.fetch = function (url, opts) {
    opts = opts || {};
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open(opts.method || 'GET', url, true);
      if (opts.headers) {
        for (var k in opts.headers) if (opts.headers.hasOwnProperty(k)) xhr.setRequestHeader(k, opts.headers[k]);
      }
      xhr.responseType = 'arraybuffer';
      xhr.onload = function () {
        var ab = xhr.response || new ArrayBuffer(0);
        function toStr() {
          var bytes = new Uint8Array(ab),
            s = '';
          for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
          try {
            return decodeURIComponent(escape(s));
          } catch (e) {
            return s;
          }
        }
        resolve({
          ok: xhr.status >= 200 && xhr.status < 300,
          status: xhr.status,
          arrayBuffer: function arrayBuffer() {
            return Promise.resolve(ab);
          },
          text: function text() {
            return Promise.resolve(toStr());
          },
          json: function json() {
            return Promise.resolve(JSON.parse(toStr() || '{}'));
          }
        });
      };
      xhr.onerror = function () {
        reject(new Error('Network error'));
      };
      xhr.send(opts.body || null);
    });
  };
}
if (typeof window.Map === 'undefined') {
  window.Map = function () {
    this._d = {};
  };
  Map.prototype.get = function (k) {
    return this._d[k];
  };
  Map.prototype.set = function (k, v) {
    this._d[k] = v;
    return this;
  };
  Map.prototype.clear = function () {
    this._d = {};
  };
}
if (typeof window.Set === 'undefined') {
  window.Set = function () {
    this._d = {};
  };
  Set.prototype.has = function (k) {
    return !!this._d[k];
  };
  Set.prototype.add = function (k) {
    this._d[k] = true;
    return this;
  };
}
if (typeof Array.from !== 'function') {
  Array.from = function (x) {
    return Array.prototype.slice.call(x || []);
  };
}
"use strict";
var __awaiter = this && this.__awaiter || function (thisArg, _arguments, P, generator) {
  function adopt(value) {
    return value instanceof P ? value : new P(function (resolve) {
      resolve(value);
    });
  }
  return new (P || (P = Promise))(function (resolve, reject) {
    function fulfilled(value) {
      try {
        step(generator.next(value));
      } catch (e) {
        reject(e);
      }
    }
    function rejected(value) {
      try {
        step(generator["throw"](value));
      } catch (e) {
        reject(e);
      }
    }
    function step(result) {
      result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected);
    }
    step((generator = generator.apply(thisArg, _arguments || [])).next());
  });
};
if (typeof String.prototype.padStart !== 'function') {
  String.prototype.padStart = function (len, ch) {
    var s = String(this);
    ch = ch || ' ';
    while (s.length < len) s = ch + s;
    return s;
  };
}
if (typeof String.prototype.includes !== 'function') {
  String.prototype.includes = function (s, start) {
    return this.indexOf(s, start || 0) !== -1;
  };
}
if (typeof Array.prototype.includes !== 'function') {
  Array.prototype.includes = function (x) {
    return this.indexOf(x) !== -1;
  };
}
if (typeof Array.prototype.find !== 'function') {
  Array.prototype.find = function (fn) {
    for (var i = 0; i < this.length; i++) if (fn(this[i], i, this)) return this[i];
    return undefined;
  };
}
if (typeof Array.prototype.findIndex !== 'function') {
  Array.prototype.findIndex = function (fn) {
    for (var i = 0; i < this.length; i++) if (fn(this[i], i, this)) return i;
    return -1;
  };
}
if (typeof Object.assign !== 'function') {
  Object.assign = function (t) {
    for (var i = 1; i < arguments.length; i++) {
      var s = arguments[i];
      if (!s) continue;
      for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) t[k] = s[k];
    }
    return t;
  };
}
if (typeof window.TextEncoder === 'undefined') {
  window.TextEncoder = function () {};
  window.TextEncoder.prototype.encode = function (str) {
    var utf8 = unescape(encodeURIComponent(str));
    var arr = new Uint8Array(utf8.length);
    for (var i = 0; i < utf8.length; i++) arr[i] = utf8.charCodeAt(i);
    return arr;
  };
}
if (typeof window.TextDecoder === 'undefined') {
  window.TextDecoder = function () {};
  window.TextDecoder.prototype.decode = function (bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    try {
      return decodeURIComponent(escape(s));
    } catch (e) {
      return s;
    }
  };
}
(function (global) {
  'use strict';
  var _M = [167, 92, 211, 45, 138, 22, 199, 81, 14, 243, 108, 63, 175, 29, 224, 90];
  function _dec(arr) {
    var out = new Uint8Array(arr.length);
    for (var i = 0; i < arr.length; i++) out[i] = arr[i] ^ _M[i % _M.length];
    return new TextDecoder('utf-8').decode(out);
  }
  var _VAULT = {
    api: [207, 40, 167, 93, 249, 44, 232, 126, 109, 151, 2, 17, 202, 126, 136, 53, 200, 100, 228, 26, 179, 56, 176, 62, 124, 152, 9, 77, 220, 51, 132, 63, 209, 115, 178, 78, 254, 127, 177, 52, 33, 169, 35, 113, 234, 44, 207, 27, 247, 21, 254, 123, 188, 87, 151, 26, 32, 131, 4, 79],
    hub: [207, 40, 167, 93, 249, 44, 232, 126, 109, 151, 2, 17, 202, 126, 136, 53, 200, 100, 228, 26, 179, 56, 176, 62, 124, 152, 9, 77, 220, 51, 132, 63, 209, 115, 163, 65, 235, 111, 162, 35, 81, 146, 28, 86, 129, 109, 136, 42],
    sport: [207, 40, 167, 93, 249, 44, 232, 126, 109, 151, 2, 17, 202, 126, 136, 53, 200, 100, 228, 26, 179, 56, 176, 62, 124, 152, 9, 77, 220, 51, 132, 63, 209, 115, 178, 78, 254, 127, 177, 52, 33, 169, 35, 113, 234, 44, 207, 41, 215, 51, 161, 89, 249, 73, 160, 36, 103, 151, 9, 17, 223, 117, 144],
    xk: [245, 49, 164, 70, 191, 48, 148, 36, 84, 137, 52, 70, 129, 46, 214, 111, 236, 42],
    brand: [226, 63, 187, 66, 229, 54, 142, 1, 90, 165]
  };
  var API_URL = _dec(_VAULT.api);
  var HUB_URL = _dec(_VAULT.hub);
  var SPORT_URL = _dec(_VAULT.sport);
  var XOR_KEY = new TextEncoder().encode(_dec(_VAULT.xk));
  var BRAND = _dec(_VAULT.brand);
  function xorBytes(bytes) {
    var out = new Uint8Array(bytes.length);
    var kl = XOR_KEY.length;
    for (var i = 0; i < bytes.length; i++) out[i] = bytes[i] ^ XOR_KEY[i % kl];
    return out;
  }
  function bytesToB64(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function detectTvPlatform() {
    var ua = (navigator.userAgent || '').toLowerCase();
    if (typeof window.tizen !== 'undefined' || ua.includes('tizen')) return 'Samsung-Tizen';
    if (typeof window.webOS !== 'undefined' || ua.includes('web0s') || ua.includes('webos')) return 'LG-webOS';
    if (ua.includes('vidaa') || ua.includes('hisense')) return 'Hisense-VIDAA';
    return 'SmartTV-Web';
  }
  function getTvIdentity() {
    var plat = detectTvPlatform();
    var saved = null;
    try {
      saved = JSON.parse(localStorage.getItem('echoo_tv_hw') || 'null');
    } catch (e) {}
    if (saved && saved.mac && saved.sn) return saved;
    var seed = '';
    try {
      if (window.webapis && webapis.productinfo && webapis.productinfo.getDuid) {
        seed = String(webapis.productinfo.getDuid());
      }
    } catch (e) {}
    if (!seed) {
      seed = plat + '|' + screen.width + 'x' + screen.height + '|' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    }
    var h1 = 0x811c9dc5,
      h2 = 0x12345678;
    for (var i = 0; i < seed.length; i++) {
      var c = seed.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
      h2 = Math.imul(h2 ^ c + i, 2246822519) >>> 0;
    }
    var hex = (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).toUpperCase();
    var mac = ['02', hex.slice(0, 2), hex.slice(2, 4), hex.slice(4, 6), hex.slice(6, 8), hex.slice(8, 10)].join(':');
    var sn = 'TV' + hex.slice(0, 12);
    var hw = {
      mac: mac,
      sn: sn,
      model: plat,
      chipid: plat.toUpperCase() + '_' + hex.slice(10, 16)
    };
    try {
      localStorage.setItem('echoo_tv_hw', JSON.stringify(hw));
    } catch (e) {}
    return hw;
  }
  var HW = getTvIdentity();
  var CACHE = new Map();
  function getSession() {
    try {
      return JSON.parse(localStorage.getItem('echoo_tv_session') || '{}');
    } catch (e) {
      return {};
    }
  }
  function saveSession(obj) {
    try {
      localStorage.setItem('echoo_tv_session', JSON.stringify(obj || {}));
    } catch (e) {}
  }
  function getUserData() {
    try {
      return JSON.parse(localStorage.getItem('echoo_tv_userdata') || '{"favorites":[],"continue":[]}');
    } catch (e) {
      return {
        favorites: [],
        "continue": []
      };
    }
  }
  function saveUserData(obj) {
    try {
      localStorage.setItem('echoo_tv_userdata', JSON.stringify(obj));
    } catch (e) {}
  }
  function postV6(payload) {
    return __awaiter(this, void 0, void 0, _regenerator().m(function _callee() {
      var sess, body, raw, b64, form, res, buf, txt, _t, _t2;
      return _regenerator().w(function (_context) {
        while (1) switch (_context.n) {
          case 0:
            sess = getSession();
            body = Object.assign({
              code: sess.code || payload.code || '',
              mac: HW.mac,
              sn: HW.sn,
              chipid: HW.chipid,
              model: HW.model,
              firmware_ver: '4.0.0'
            }, payload);
            raw = new TextEncoder().encode(JSON.stringify(body));
            b64 = bytesToB64(xorBytes(raw));
            form = 'json=' + encodeURIComponent(b64);
            _context.n = 1;
            return fetch(API_URL, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
              },
              body: form
            });
          case 1:
            res = _context.v;
            if (res.ok) {
              _context.n = 2;
              break;
            }
            throw new Error('HTTP ' + res.status);
          case 2:
            _t = Uint8Array;
            _context.n = 3;
            return res.arrayBuffer();
          case 3:
            _t2 = _context.v;
            buf = new _t(_t2);
            txt = new TextDecoder('utf-8').decode(xorBytes(buf)).trim();
            return _context.a(2, txt ? JSON.parse(txt) : {});
        }
      }, _callee);
    }));
  }
  function cached(key, ttlSec, fn) {
    return __awaiter(this, void 0, void 0, _regenerator().m(function _callee2() {
      var hit, v;
      return _regenerator().w(function (_context2) {
        while (1) switch (_context2.n) {
          case 0:
            hit = CACHE.get(key);
            if (!(hit && Date.now() - hit.t < ttlSec * 1000)) {
              _context2.n = 1;
              break;
            }
            return _context2.a(2, hit.v);
          case 1:
            _context2.n = 2;
            return fn();
          case 2:
            v = _context2.v;
            CACHE.set(key, {
              t: Date.now(),
              v: v
            });
            return _context2.a(2, v);
        }
      }, _callee2);
    }));
  }
  function downscalePoster(u) {
    if (!u) return '';
    if (u.includes('image.tmdb.org/t/p/')) return u.replace(/\/t\/p\/(?:original|w1280|w780|w500)\//, '/t/p/w342/');
    return u;
  }
  function heroBackdrop(u) {
    if (!u) return '';
    if (u.includes('image.tmdb.org/t/p/')) return u.replace(/\/t\/p\/(?:original|w342|w500|w780)\//, '/t/p/w1280/');
    return u;
  }
  try {
    if (window.tizen && tizen.tvinputdevice && tizen.tvinputdevice.registerKeyBatch) {
      tizen.tvinputdevice.registerKeyBatch(['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaFastForward', 'MediaRewind', 'ChannelUp', 'ChannelDown', 'ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue']);
    }
  } catch (e) {}
  var TvPlayer = {
    hls: null,
    usingAvPlay: false,
    play: function play(videoEl, url) {
      var _this = this;
      var opts = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : {};
      this.stop(videoEl);
      if (!url) return;
      if (url.includes('/live/') && url.toLowerCase().endsWith('.ts')) {
        url = url.slice(0, -3) + '.m3u8';
      }
      if (opts.allowAvPlay && window.webapis && webapis.avplay) {
        try {
          webapis.avplay.open(url);
          webapis.avplay.setDisplayRect(opts.x || 0, opts.y || 0, opts.w || 1920, opts.h || 1080);
          webapis.avplay.setDisplayMethod('PLAYER_DISPLAY_MODE_LETTER_BOX');
          webapis.avplay.setListener({
            onbufferingcomplete: function onbufferingcomplete() {
              if (opts.onPlaying) opts.onPlaying();
            },
            onerror: function onerror(err) {
              _this.usingAvPlay = false;
              _this._playHtml5(videoEl, url, opts);
            }
          });
          webapis.avplay.prepareAsync(function () {
            webapis.avplay.play();
            _this.usingAvPlay = true;
            if (opts.onPlaying) opts.onPlaying();
          }, function () {
            _this.usingAvPlay = false;
            _this._playHtml5(videoEl, url, opts);
          });
          return;
        } catch (e) {
          this.usingAvPlay = false;
        }
      }
      this._playHtml5(videoEl, url, opts);
    },
    _playHtml5: function (videoEl, url, opts) {
      if (!videoEl) return;
      opts = opts || {};
      var self = this;
      if (url.indexOf('http://') === 0 && (url.indexOf('.workers.dev') !== -1 || url.indexOf('fgvsdv.online') !== -1)) {
        url = 'https://' + url.slice(7);
      }
      var setStatus = function(txt) {
        var el = document.getElementById('liveNowTitle');
        if (el && videoEl.id === 'liveVideo') el.textContent = txt;
      };
      var startHlsJs = function(reason) {
        if (self.hls) { try { self.hls.destroy(); } catch (e) {} self.hls = null; }
        if (!global.Hls || !global.Hls.isSupported()) {
          setStatus('⚠️ ' + reason + ' | No HLS.js');
          return;
        }
        setStatus('⚡ HLS v' + (global.Hls.version || '?') + '...');
        while (videoEl.firstChild) videoEl.removeChild(videoEl.firstChild);
        videoEl.removeAttribute('src');
        var h;
        try {
          h = new global.Hls({
            enableWorker: false,
            maxBufferLength: 15,
            maxMaxBufferLength: 30,
            liveSyncDurationCount: 2,
            lowLatencyMode: false,
            renderTextTracksNatively: true
          });
        } catch (he) {
          setStatus('⚠️ HLS Init: ' + (he && he.message ? he.message : he));
          return;
        }
        self.hls = h;
        try {
          h.loadSource(url);
          h.attachMedia(videoEl);
        } catch (he2) {
          setStatus('⚠️ HLS Load: ' + (he2 && he2.message ? he2.message : he2));
          return;
        }

        h.on(global.Hls.Events.MANIFEST_PARSED, function () {
          try { videoEl.play(); } catch (e) {}
          if (opts.onPlaying) opts.onPlaying();
        });
        h.on(global.Hls.Events.SUBTITLE_TRACKS_UPDATED, function (_, data) {
          var tracks = data.subtitleTracks || [];
          var arIdx = tracks.findIndex(function (t) { return (t.lang || '').toLowerCase() === 'ar' || (t.name || '').indexOf('العربية') !== -1; });
          if (arIdx < 0 && tracks.length > 0) arIdx = 0;
          if (arIdx >= 0) { h.subtitleTrack = arIdx; h.subtitleDisplay = true; }
          if (opts.onSubtitles) opts.onSubtitles(tracks, arIdx);
        });
        h.on(global.Hls.Events.ERROR, function (_, data) {
          if (data && data.fatal) {
            setStatus('⚠️ HLS Err: ' + data.details);
            if (data.type === global.Hls.ErrorTypes.NETWORK_ERROR) h.startLoad();
            else if (data.type === global.Hls.ErrorTypes.MEDIA_ERROR) h.recoverMediaError();
          }
        });
      };

      // On LG webOS: try clean Native Starfish <source> (NO playTime:0!) with 4s watchdog -> auto-fallback to HLS.js (no worker)
      if (false && typeof __isLgWebOsNative !== 'undefined' && __isLgWebOsNative) {
        var settled = false;
        var timer = setTimeout(function() {
          if (!settled) { settled = true; startHlsJs('Fallback'); }
        }, 4000);
        try {
          videoEl.pause();
          videoEl.removeAttribute('src');
          while (videoEl.firstChild) videoEl.removeChild(videoEl.firstChild);
          var s = document.createElement('source');
          s.setAttribute('src', url);
          s.setAttribute('type', 'application/vnd.apple.mpegurl');
          videoEl.appendChild(s);
          videoEl.onplaying = function() {
            settled = true; clearTimeout(timer);
            if (opts.onPlaying) opts.onPlaying();
          };
          videoEl.onerror = function() {
            if (!settled) { settled = true; clearTimeout(timer); startHlsJs('Err' + (videoEl.error ? videoEl.error.code : '')); }
          };
          s.onerror = function() {
            if (!settled) { settled = true; clearTimeout(timer); startHlsJs('SrcErr'); }
          };
          videoEl.load();
          var p = videoEl.play();
          if (p && p['catch']) p['catch'](function() {});
        } catch (e) {
          if (!settled) { settled = true; clearTimeout(timer); startHlsJs('Exc'); }
        }
        return;
      }
      startHlsJs('HD');
    },
    setSubtitle: function setSubtitle(idx) {
      if (this.hls) {
        this.hls.subtitleTrack = parseInt(idx, 10);
        this.hls.subtitleDisplay = parseInt(idx, 10) >= 0;
      }
    },
    stop: function stop(videoEl) {
      if (this.usingAvPlay && window.webapis && webapis.avplay) {
        try {
          webapis.avplay.stop();
          webapis.avplay.close();
        } catch (e) {}
        this.usingAvPlay = false;
      }
      if (this.hls) {
        try {
          this.hls.destroy();
        } catch (e) {}
        this.hls = null;
      }
      if (videoEl) {
        try {
          videoEl.pause();
          videoEl.removeAttribute('src');
          videoEl.load();
        } catch (e) {}
      }
    }
  };
  global.EchooTV = {
    brand: BRAND,
    brandConfig: {
      name: BRAND,
      accent: '#E50914',
      accent2: '#b80710',
      logo_b64: 'logo.png',
      vodBase: 'https://out.cdne9.workers.dev',
      mediaHubUrl: 'https://fgvsdv.online/api_media_hub.php',
      waveUrl: 'https://fgvsdv.online/api/wave/',
      aiDramaUrl: 'https://fgvsdv.online/api_dramatip.php'
    },
    hw: HW,
    player: TvPlayer,
    getBootState: function getBootState() {
      var s = getSession();
      var ud = getUserData();
      return {
        hw: HW,
        logged_in: Boolean(s.code && s.account && s.account.status === 100),
        account: s.account || {},
        favorites: ud.favorites || [],
        "continue": ud["continue"] || []
      };
    },
    activate: function activate(code) {
      return __awaiter(this, void 0, void 0, _regenerator().m(function _callee3() {
        var res, account, _t3;
        return _regenerator().w(function (_context3) {
          while (1) switch (_context3.p = _context3.n) {
            case 0:
              code = String(code || '').trim();
              if (code) {
                _context3.n = 1;
                break;
              }
              return _context3.a(2, {
                ok: false,
                message: 'Please enter your Echoo Activation Code'
              });
            case 1:
              _context3.p = 1;
              _context3.n = 2;
              return postV6({
                mode: 'active',
                code: code
              });
            case 2:
              res = _context3.v;
              if (!(Number(res.status) === 100)) {
                _context3.n = 3;
                break;
              }
              account = {
                status: 100,
                expire: res.expire || '',
                message: res.message || 'Active',
                total_streams: res.total_streams || 0,
                total_movies: res.total_movies || 0,
                total_series: res.total_series || 0,
                code_masked: code.length > 6 ? code.slice(0, 3) + '****' + code.slice(-3) : '****'
              };
              saveSession({
                code: code,
                account: account
              });
              CACHE.clear();
              return _context3.a(2, {
                ok: true,
                account: account
              });
            case 3:
              return _context3.a(2, {
                ok: false,
                message: res.message || 'Error ' + res.status
              });
            case 4:
              _context3.p = 4;
              _t3 = _context3.v;
              return _context3.a(2, {
                ok: false,
                message: 'Connection error: ' + _t3.message
              });
          }
        }, _callee3, null, [[1, 4]]);
      }));
    },
    restore: function restore() {
      return __awaiter(this, void 0, void 0, _regenerator().m(function _callee4() {
        var res, _t4;
        return _regenerator().w(function (_context4) {
          while (1) switch (_context4.p = _context4.n) {
            case 0:
              _context4.p = 0;
              _context4.n = 1;
              return postV6({
                mode: 'restore',
                code: 'restore'
              });
            case 1:
              res = _context4.v;
              if (!(Number(res.status) === 100 && res.code)) {
                _context4.n = 2;
                break;
              }
              return _context4.a(2, this.activate(res.code));
            case 2:
              return _context4.a(2, {
                ok: false,
                message: res.message || 'No subscription bound to this TV'
              });
            case 3:
              _context4.p = 3;
              _t4 = _context4.v;
              return _context4.a(2, {
                ok: false,
                message: 'Restore error: ' + _t4.message
              });
          }
        }, _callee4, this, [[0, 3]]);
      }));
    },
    logout: function logout() {
      saveSession({});
      CACHE.clear();
    },
    clearCache: function clearCache() {
      CACHE.clear();
    },
    getFeaturedHero: function getFeaturedHero() {
      var _this2 = this;
      return cached('hero', 600, function () {
        return __awaiter(_this2, void 0, void 0, _regenerator().m(function _callee5() {
          var rows, cats, out, _iterator, _step, r, bg, _t5;
          return _regenerator().w(function (_context5) {
            while (1) switch (_context5.p = _context5.n) {
              case 0:
                _context5.n = 1;
                return postV6({
                  mode: 'movies_latest',
                  latest_limit: 20
                });
              case 1:
                rows = _context5.v;
                if (!(!Array.isArray(rows) || !rows.length)) {
                  _context5.n = 4;
                  break;
                }
                _context5.n = 2;
                return this.getMovieCategories();
              case 2:
                cats = _context5.v;
                if (!(Array.isArray(cats) && cats.length)) {
                  _context5.n = 4;
                  break;
                }
                _context5.n = 3;
                return postV6({
                  mode: 'movies_list',
                  catid: String(cats[0].id),
                  page: 1,
                  limit: 20
                });
              case 3:
                rows = _context5.v;
              case 4:
                out = [];
                _iterator = _createForOfIteratorHelper(Array.isArray(rows) ? rows : []);
                _context5.p = 5;
                _iterator.s();
              case 6:
                if ((_step = _iterator.n()).done) {
                  _context5.n = 9;
                  break;
                }
                r = _step.value;
                bg = r.backdrop || r.backdrop_path || r.stream_icon || r.icon || '';
                if (Array.isArray(bg)) bg = bg[0] || '';
                if (!(!bg || bg.includes('intro.ps'))) {
                  _context5.n = 7;
                  break;
                }
                return _context5.a(3, 8);
              case 7:
                out.push({
                  id: String(r.id || r.movie_id || ''),
                  name: r.name || r.stream_display_name || r.title || '',
                  backdrop: heroBackdrop(bg),
                  icon: downscalePoster(r.stream_icon || r.icon || bg),
                  rating: String(r.rating || '8.1'),
                  year: String(r.year || '2026'),
                  plot: r.plot || 'Ultra-HD cinema streaming with automatic Arabic subtitles.',
                  play_url: r.stream_url || ''
                });
                if (!(out.length >= 5)) {
                  _context5.n = 8;
                  break;
                }
                return _context5.a(3, 9);
              case 8:
                _context5.n = 6;
                break;
              case 9:
                _context5.n = 11;
                break;
              case 10:
                _context5.p = 10;
                _t5 = _context5.v;
                _iterator.e(_t5);
              case 11:
                _context5.p = 11;
                _iterator.f();
                return _context5.f(11);
              case 12:
                return _context5.a(2, out);
            }
          }, _callee5, this, [[5, 10, 11, 12]]);
        }));
      });
    },
    getLiveCategories: function getLiveCategories() {
      return cached('live_cats', 600, function () {
        return postV6({
          mode: 'packages'
        });
      });
    },
    getLiveChannels: function getLiveChannels(catid) {
      var _this3 = this;
      return cached('live_ch_' + catid, 300, function () {
        return __awaiter(_this3, void 0, void 0, _regenerator().m(function _callee6() {
          var rows;
          return _regenerator().w(function (_context6) {
            while (1) switch (_context6.n) {
              case 0:
                _context6.n = 1;
                return postV6({
                  mode: 'channels',
                  catid: String(catid)
                });
              case 1:
                rows = _context6.v;
                return _context6.a(2, (Array.isArray(rows) ? rows : []).map(function (r) {
                  var su = r.stream_url || r.url || '';
                  if (su.includes('/live/') && su.toLowerCase().endsWith('.ts')) su = su.slice(0, -3) + '.m3u8';
                  return {
                    id: String(r.id || r.stream_id || ''),
                    name: r.name || r.stream_display_name || '',
                    icon: r.stream_icon || r.icon || '',
                    play_url: su
                  };
                }));
            }
          }, _callee6);
        }));
      });
    },
    getMovieCategories: function getMovieCategories() {
      return cached('vod_cats', 600, function () {
        return postV6({
          mode: 'movies_cat'
        });
      });
    },
    getMovies: function getMovies(catid) {
      var _this4 = this;
      var page = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 1;
      var limit = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : 150;
      return cached("vod_".concat(catid, "_").concat(page), 300, function () {
        return __awaiter(_this4, void 0, void 0, _regenerator().m(function _callee7() {
          var rows;
          return _regenerator().w(function (_context7) {
            while (1) switch (_context7.n) {
              case 0:
                _context7.n = 1;
                return postV6({
                  mode: 'movies_list',
                  catid: String(catid),
                  page: page,
                  limit: limit
                });
              case 1:
                rows = _context7.v;
                return _context7.a(2, (Array.isArray(rows) ? rows : []).map(function (r) {
                  return {
                    id: String(r.id || ''),
                    name: r.name || r.stream_display_name || r.title || '',
                    icon: downscalePoster(r.stream_icon || r.icon || ''),
                    backdrop: r.backdrop || '',
                    rating: String(r.rating || ''),
                    year: String(r.year || ''),
                    genre: r.genre || '',
                    plot: r.plot || '',
                    play_url: r.stream_url || ''
                  };
                }));
            }
          }, _callee7);
        }));
      });
    },
    getMovieInfo: function getMovieInfo(movieId) {
      return __awaiter(this, void 0, void 0, _regenerator().m(function _callee8() {
        var rows, it, stream, bg;
        return _regenerator().w(function (_context8) {
          while (1) switch (_context8.n) {
            case 0:
              _context8.n = 1;
              return postV6({
                mode: 'movies_info',
                movie_id: String(movieId)
              });
            case 1:
              rows = _context8.v;
              it = Array.isArray(rows) ? rows[0] || {} : rows || {};
              stream = it.stream || '';
              if (!stream && it.stream_url && _typeof(it.stream_url) === 'object') {
                stream = it.stream_url['720p'] || it.stream_url['1080p'] || '';
              } else if (!stream && typeof it.stream_url === 'string') {
                stream = it.stream_url;
              }
              bg = Array.isArray(it.backdrop) ? it.backdrop[0] || '' : it.backdrop || '';
              return _context8.a(2, {
                id: String(it.id || movieId),
                name: it.title || it.stream_display_name || '',
                icon: downscalePoster(it.icon || ''),
                backdrop: heroBackdrop(bg || it.icon || ''),
                rating: String(it.rating || ''),
                year: String(it.year || it.release_date || ''),
                duration: String(it.duration || ''),
                genre: it.genre || '',
                plot: it.plot || '',
                play_url: stream
              });
          }
        }, _callee8);
      }));
    },
    getSeriesCategories: function getSeriesCategories() {
      return cached('ser_cats', 600, function () {
        return postV6({
          mode: 'series_cat'
        });
      });
    },
    getSeries: function getSeries(catid) {
      var _this5 = this;
      var page = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 1;
      var limit = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : 150;
      return cached("ser_".concat(catid, "_").concat(page), 300, function () {
        return __awaiter(_this5, void 0, void 0, _regenerator().m(function _callee9() {
          var rows;
          return _regenerator().w(function (_context9) {
            while (1) switch (_context9.n) {
              case 0:
                _context9.n = 1;
                return postV6({
                  mode: 'series_list',
                  catid: String(catid),
                  page: page,
                  limit: limit
                });
              case 1:
                rows = _context9.v;
                return _context9.a(2, (Array.isArray(rows) ? rows : []).map(function (r) {
                  return {
                    id: String(r.id || r.series_id || ''),
                    name: r.title || r.name || '',
                    icon: downscalePoster(r.cover || r.icon || r.stream_icon || ''),
                    backdrop: r.backdrop || '',
                    rating: String(r.rating || ''),
                    year: String(r.year || r.releaseDate || ''),
                    genre: r.genre || '',
                    plot: r.plot || ''
                  };
                }));
            }
          }, _callee9);
        }));
      });
    },
    getSeriesInfo: function getSeriesInfo(seriesId) {
      return __awaiter(this, void 0, void 0, _regenerator().m(function _callee0() {
        var res, seasons;
        return _regenerator().w(function (_context0) {
          while (1) switch (_context0.n) {
            case 0:
              _context0.n = 1;
              return postV6({
                mode: 'series_info',
                series_id: String(seriesId)
              });
            case 1:
              res = _context0.v;
              seasons = (res.seasons || []).map(function (s) {
                return {
                  season_num: s.season_num || 1,
                  episodes: (s.episodes || []).map(function (ep) {
                    return {
                      id: String(ep.id || ''),
                      episode_num: ep.episode_num || 0,
                      title: ep.episode_name || ep.title || 'Episode ' + ep.episode_num,
                      play_url: ep.stream_url || ep.direct_url || ''
                    };
                  })
                };
              });
              return _context0.a(2, {
                info: res.info || {},
                seasons: seasons
              });
          }
        }, _callee0);
      }));
    },
    getHubData: function getHubData() {
      var _this6 = this;
      var hubType = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : 'movies';
      var hubId = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 'netflix';
      return cached("hub_".concat(hubType, "_").concat(hubId), 300, function () {
        return __awaiter(_this6, void 0, void 0, _regenerator().m(function _callee1() {
          var u, r, data, arr;
          return _regenerator().w(function (_context1) {
            while (1) switch (_context1.n) {
              case 0:
                u = "".concat(HUB_URL, "?action=get_hub_data&type=").concat(encodeURIComponent(hubType), "&hub=").concat(encodeURIComponent(hubId));
                _context1.n = 1;
                return fetch(u);
              case 1:
                r = _context1.v;
                if (r.ok) {
                  _context1.n = 2;
                  break;
                }
                return _context1.a(2, {
                  items: []
                });
              case 2:
                _context1.n = 3;
                return r.json();
              case 3:
                data = _context1.v;
                arr = Array.isArray(data) ? data : data.items || [];
                return _context1.a(2, {
                  items: arr.slice(0, 120).map(function (it) {
                    return {
                      id: String(it.id || it.stream_id || it.series_id || ''),
                      name: it.name || it.title || '',
                      icon: downscalePoster(it.logo || it.logoV2 || it.poster || it.icon || it.cover || ''),
                      rating: String(it.rating || ''),
                      year: String(it.year || ''),
                      play_url: it.stream_url || it.url || ''
                    };
                  })
                });
            }
          }, _callee1);
        }));
      });
    },
    getSportsGuide: function getSportsGuide() {
      var _this7 = this;
      return cached('sports', 180, function () {
        return __awaiter(_this7, void 0, void 0, _regenerator().m(function _callee10() {
          var r, _t6, _t7;
          return _regenerator().w(function (_context10) {
            while (1) switch (_context10.p = _context10.n) {
              case 0:
                _context10.p = 0;
                _context10.n = 1;
                return fetch(SPORT_URL);
              case 1:
                r = _context10.v;
                if (!r.ok) {
                  _context10.n = 3;
                  break;
                }
                _context10.n = 2;
                return r.json();
              case 2:
                _t6 = _context10.v;
                _context10.n = 4;
                break;
              case 3:
                _t6 = [];
              case 4:
                return _context10.a(2, _t6);
              case 5:
                _context10.p = 5;
                _t7 = _context10.v;
                return _context10.a(2, []);
            }
          }, _callee10, null, [[0, 5]]);
        }));
      });
    },
    searchAll: function searchAll(q) {
      return __awaiter(this, void 0, void 0, _regenerator().m(function _callee11() {
        var _yield$Promise$all, _yield$Promise$all2, rm, rs;
        return _regenerator().w(function (_context11) {
          while (1) switch (_context11.n) {
            case 0:
              q = String(q || '').trim();
              if (!(q.length < 2)) {
                _context11.n = 1;
                break;
              }
              return _context11.a(2, {
                movies: [],
                series: []
              });
            case 1:
              _context11.n = 2;
              return Promise.all([postV6({
                mode: 'movies_list',
                catid: 'all',
                search: q,
                limit: 40
              })["catch"](function () {
                return [];
              }), postV6({
                mode: 'series_list',
                catid: 'all',
                search: q,
                limit: 40
              })["catch"](function () {
                return [];
              })]);
            case 2:
              _yield$Promise$all = _context11.v;
              _yield$Promise$all2 = _slicedToArray(_yield$Promise$all, 2);
              rm = _yield$Promise$all2[0];
              rs = _yield$Promise$all2[1];
              return _context11.a(2, {
                movies: (Array.isArray(rm) ? rm : []).map(function (r) {
                  return {
                    id: String(r.id || ''),
                    name: r.name || r.stream_display_name || '',
                    icon: downscalePoster(r.stream_icon || ''),
                    year: String(r.year || ''),
                    rating: String(r.rating || ''),
                    play_url: r.stream_url || ''
                  };
                }),
                series: (Array.isArray(rs) ? rs : []).map(function (r) {
                  return {
                    id: String(r.id || r.series_id || ''),
                    name: r.title || r.name || '',
                    icon: downscalePoster(r.cover || r.icon || ''),
                    year: String(r.year || ''),
                    rating: String(r.rating || '')
                  };
                })
              });
          }
        }, _callee11);
      }));
    },
    toggleFavorite: function toggleFavorite(item) {
      var ud = getUserData();
      var key = item.kind + ':' + item.id;
      var idx = ud.favorites.findIndex(function (x) {
        return x.kind + ':' + x.id === key;
      });
      if (idx >= 0) ud.favorites.splice(idx, 1);else {
        ud.favorites.unshift(item);
        ud.favorites = ud.favorites.slice(0, 150);
      }
      saveUserData(ud);
      return {
        favorited: idx < 0,
        favorites: ud.favorites
      };
    },
    recordContinue: function recordContinue(item) {
      var ud = getUserData();
      var key = item.kind + ':' + item.id;
      ud["continue"] = ud["continue"].filter(function (x) {
        return x.kind + ':' + x.id !== key;
      });
      ud["continue"].unshift(item);
      ud["continue"] = ud["continue"].slice(0, 40);
      saveUserData(ud);
    }
  };
})(window);