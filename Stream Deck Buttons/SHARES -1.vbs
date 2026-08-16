Set request = CreateObject("MSXML2.XMLHTTP")
request.Open "GET", "http://127.0.0.1:8913/api/action?name=decrement", False
request.Send
